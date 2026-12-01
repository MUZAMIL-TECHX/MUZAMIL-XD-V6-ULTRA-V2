const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { execFile } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const webp = require('node-webpmux');
const settings = require('../settings');
const { channelInfo, react } = require('../lib/muzStyle');

// WhatsApp animated sticker limit
const MAX_STICKER_BYTES = 500 * 1024;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

// Best quality first; each next step is smaller, until the size limit is met.
const PROFILES = [
    { seconds: 6, fps: 15, quality: 60, inner: 512 },
    { seconds: 6, fps: 12, quality: 45, inner: 512 },
    { seconds: 6, fps: 10, quality: 30, inner: 512 },
    { seconds: 6, fps: 10, quality: 25, inner: 384 },
    { seconds: 5, fps: 8, quality: 20, inner: 320 },
    { seconds: 4, fps: 8, quality: 10, inner: 256 },
    { seconds: 3, fps: 6, quality: 5, inner: 192 }
];

// Videos can arrive wrapped in ephemeral / view-once / document containers.
function unwrap(content) {
    let current = content;
    for (let i = 0; i < 5 && current; i++) {
        const inner = current.ephemeralMessage?.message ||
            current.viewOnceMessage?.message ||
            current.viewOnceMessageV2?.message ||
            current.viewOnceMessageV2Extension?.message ||
            current.documentWithCaptionMessage?.message;
        if (!inner) break;
        current = inner;
    }
    return current;
}

function pickVideo(content) {
    const body = unwrap(content);
    if (body?.videoMessage) return { media: body.videoMessage, type: 'video' };
    if (body?.documentMessage?.mimetype?.startsWith('video/')) {
        return { media: body.documentMessage, type: 'document' };
    }
    return null;
}

// The replied video wins; otherwise a video sent with the command as caption.
function findVideo(message) {
    const body = unwrap(message.message);
    const quoted = body?.extendedTextMessage?.contextInfo?.quotedMessage ||
        body?.videoMessage?.contextInfo?.quotedMessage;
    return pickVideo(quoted) || pickVideo(body);
}

function encode(input, output, { seconds, fps, quality, inner }) {
    // Scale into an "inner" box, then pad to the 512x512 transparent canvas.
    const filter = [
        `fps=${fps}`,
        `scale=${inner}:${inner}:force_original_aspect_ratio=decrease`,
        'format=rgba',
        'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0'
    ].join(',');

    const args = [
        '-y', '-i', input,
        '-t', String(seconds),
        '-vf', filter,
        '-an',
        '-c:v', 'libwebp',
        '-pix_fmt', 'yuva420p',
        '-quality', String(quality),
        '-compression_level', '4',
        '-loop', '0',
        '-vsync', '0',
        '-f', 'webp',
        output
    ];

    return new Promise((resolve, reject) => {
        execFile('ffmpeg', args, { timeout: 90000, maxBuffer: 10 * 1024 * 1024 }, (error, _stdout, stderr) => {
            if (!error) return resolve();
            error.stderr = String(stderr || '').slice(-1500);
            reject(error);
        });
    });
}

async function videoToStickerBuffer(videoBuffer) {
    const tmpDir = path.join(process.cwd(), 'tmp');
    fs.mkdirSync(tmpDir, { recursive: true });
    const id = crypto.randomBytes(8).toString('hex');
    const input = path.join(tmpDir, `vts_${id}.mp4`);
    const output = path.join(tmpDir, `vts_${id}.webp`);

    try {
        fs.writeFileSync(input, videoBuffer);
        for (const profile of PROFILES) {
            await encode(input, output, profile);
            const result = fs.readFileSync(output);
            // keep a little room for the pack-name metadata
            if (result.length <= MAX_STICKER_BYTES - 2048) return result;
        }
        throw new Error('STICKER_TOO_LARGE');
    } finally {
        for (const file of [input, output]) {
            try { fs.unlinkSync(file); } catch (_) {}
        }
    }
}

async function addPackInfo(stickerBuffer) {
    const json = Buffer.from(JSON.stringify({
        'sticker-pack-id': crypto.randomBytes(32).toString('hex'),
        'sticker-pack-name': settings.packname,
        'sticker-pack-publisher': settings.author,
        'emojis': ['🤖']
    }), 'utf8');
    const header = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
    const exif = Buffer.concat([header, json]);
    exif.writeUIntLE(json.length, 14, 4);

    const image = new webp.Image();
    await image.load(stickerBuffer);
    image.exif = exif;
    return image.save(null);
}

async function videoToStickerCommand(sock, chatId, message) {
    const reply = (text) => sock.sendMessage(chatId, { text, ...channelInfo }, { quoted: message });

    try {
        const video = findVideo(message);
        if (!video) {
            return await reply('🎬 Kisi video ya GIF par reply karke *.videotosticker* likhein.');
        }
        if (Number(video.media.fileLength || 0) > MAX_VIDEO_BYTES) {
            return await reply('❌ Video bohat bari hai. 30MB se choti video bhejein.');
        }

        await react(sock, message, '⏳');

        const stream = await downloadContentFromMessage(video.media, video.type);
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const videoBuffer = Buffer.concat(chunks);
        if (!videoBuffer.length) throw new Error('Empty media download');

        const sticker = await addPackInfo(await videoToStickerBuffer(videoBuffer));
        await sock.sendMessage(chatId, { sticker }, { quoted: message });
        await react(sock, message, '✅');
    } catch (error) {
        console.error('videotosticker error:', error.message, error.stderr || '');
        await react(sock, message, '❌');
        const reason = error.code === 'ENOENT'
            ? 'Server par ffmpeg install nahi hai.'
            : error.message === 'STICKER_TOO_LARGE'
                ? 'Video sticker size limit mein fit nahi hui. Choti clip try karein.'
                : 'Video download ya convert nahi ho saki. Video dobara bhej kar try karein.';
        await reply(`❌ ${reason}`);
    }
}

module.exports = {
    videoToStickerCommand,
    videoToStickerBuffer,
    findVideo
};
