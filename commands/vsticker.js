'use strict';

const { randomBytes } = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs/promises');
const path = require('path');
const os = require('os');
const webp = require('node-webpmux');
const baileys = require('@whiskeysockets/baileys');
const { proto, prepareWAMessageMedia, downloadMediaMessage, normalizeMessageContent } = baileys;

const run = promisify(execFile);

// ═══════════════════════════════════════════════════════════
//                    🎯 CHANNEL INFO (FORWARD ON)
// ═══════════════════════════════════════════════════════════
const channelInfo = {
    contextInfo: {
        forwardingScore: 1,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
            newsletterJid: '120363426106687970@newsletter',
            newsletterName: '𝑀𝑼𝑍𝜦𝑀𝜤𝐋-𝑿𝑫',
            serverMessageId: -1
        }
    }
};

// System ffmpeg first, then ffmpeg-static from package.json
let ffmpegBin = null;
async function getFfmpeg() {
    if (ffmpegBin) return ffmpegBin;
    try { await run('ffmpeg', ['-version']); ffmpegBin = 'ffmpeg'; return ffmpegBin; } catch (e) { }
    try { const p = require('ffmpeg-static'); if (p) { ffmpegBin = p; return ffmpegBin; } } catch (e) { }
    throw new Error('ffmpeg not found (install ffmpeg or run npm i ffmpeg-static).');
}

const MAX_SEC = 25;
const SESSION_SEC = 60;
const sessions = (globalThis.__stickervidSessions ||= new Map());

function clearSession(key) {
    const session = sessions.get(key);
    if (session && session.timer) clearTimeout(session.timer);
    sessions.delete(key);
}

const KINDS = { stickerMessage: 'sticker', imageMessage: 'image', videoMessage: 'video', audioMessage: 'audio' };

function pick(content, download) {
    if (!content) return null;
    for (const [type, kind] of Object.entries(KINDS)) {
        const body = content[type];
        if (body) return { kind, seconds: Number(body.seconds || 0), animated: Boolean(body.isAnimated), download };
    }
    return null;
}

function getMedia(sock, msg) {
    const dl = (m) => downloadMediaMessage(m, 'buffer', {}, { logger: sock.logger || console, reuploadRequest: sock.updateMediaMessage });
    const content = normalizeMessageContent(msg.message);
    const own = pick(content, () => dl(msg));
    const info = Object.values(content || {}).map((v) => v && typeof v === 'object' && v.contextInfo).find((c) => c && c.quotedMessage);
    const quoted = info?.quotedMessage
        ? pick(normalizeMessageContent(info.quotedMessage), () =>
            dl({ key: { remoteJid: msg.key.remoteJid, id: info.stanzaId, participant: info.participant }, message: info.quotedMessage }))
        : null;
    return own || quoted;
}

async function ff(input, inExt, outExt, args) {
    const id = randomBytes(6).toString('hex');
    const inFile = path.join(os.tmpdir(), `stickervid_${id}.${inExt}`);
    const outFile = path.join(os.tmpdir(), `stickervid_${id}_out.${outExt}`);
    try {
        await fs.writeFile(inFile, input);
        const { stderr } = await run(await getFfmpeg(), ['-y', '-i', inFile, ...args, outFile], { maxBuffer: 1024 * 1024 * 32 });
        return { data: await fs.readFile(outFile), stderr };
    } finally {
        await fs.unlink(inFile).catch(() => {});
        await fs.unlink(outFile).catch(() => {});
    }
}

const SCALE = 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000,setsar=1';

async function videoToWebp(buffer) {
    let out;
    for (const [fps, q] of [[10, 50], [8, 36], [6, 24], [5, 16]]) {
        out = (await ff(buffer, 'mp4', 'webp', ['-t', String(MAX_SEC), '-vf', `fps=${fps},${SCALE}`, '-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', String(q), '-loop', '0', '-preset', 'picture', '-an'])).data;
        if (out.length <= 880 * 1024) break;
    }
    if (out.length > 1024 * 1024) throw new Error('Video is too long for a sticker.');
    return out;
}

async function imageToWebp(buffer) {
    return (await ff(buffer, 'jpg', 'webp', ['-vf', SCALE, '-c:v', 'libwebp', '-lossless', '0', '-q:v', '80', '-an'])).data;
}

async function toSticker(buffer, kind, pack, author) {
    let data = buffer;
    if (kind === 'video') data = await videoToWebp(buffer);
    else if (kind === 'image') data = await imageToWebp(buffer);

    const json = { 'sticker-pack-id': 'com.muzamil.vsticker', 'sticker-pack-name': pack, 'sticker-pack-publisher': author, emojis: ['🎬'] };
    const head = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
    const body = Buffer.from(JSON.stringify(json), 'utf-8');
    const exif = Buffer.concat([head, body]);
    exif.writeUIntLE(body.length, 14, 4);

    const img = new webp.Image();
    await img.load(data);
    img.exif = exif;
    return await img.save(null);
}

async function toAudioMessage(sock, buffer, ext, fallbackSec = 0) {
    const { data, stderr } = await ff(buffer, ext, 'ogg', ['-vn', '-map', '0:a:0', '-t', String(MAX_SEC), '-af', 'aresample=48000:async=1:first_pts=0', '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', '-compression_level', '10', '-ac', '1', '-ar', '48000', '-application', 'audio', '-avoid_negative_ts', 'make_zero', '-f', 'ogg']);
    if (data.length < 200) throw new Error('Audio is empty or too short.');

    const times = [...stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)].pop();
    const real = times ? +times[1] * 3600 + +times[2] * 60 + +times[3] : 0;

    const { audioMessage } = await prepareWAMessageMedia({ audio: data, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { upload: sock.waUploadToServer });
    audioMessage.seconds = Math.max(1, Math.min(MAX_SEC, Math.round(real || fallbackSec || 5)));
    audioMessage.ptt = true;
    audioMessage.mimetype = 'audio/ogg; codecs=opus';
    if (!audioMessage.waveform?.length) audioMessage.waveform = Buffer.from(Array.from({ length: 64 }, (_, i) => 18 + (data[(i * 19 + 7) % data.length] % 76)));
    return audioMessage;
}

async function sendAudioSticker(sock, chat, sticker, animated, audioMsg) {
    patchProto(proto);
    const prepared = await prepareWAMessageMedia({ sticker, isAnimated: animated }, { upload: sock.waUploadToServer });
    prepared.stickerMessage.isAnimated = Boolean(animated);
    prepared.stickerMessage.audioMessage = audioMsg;

    await sock.relayMessage(chat, {
        __proto__: prepared,
        audioStickerMessage: { message: prepared },
        messageContextInfo: { messageSecret: randomBytes(32) }
    }, {});
}

function patchProto(proto) {
    const M = proto?.Message;
    if (!M || M.__stickervidPatched) return;

    if (M.StickerMessage) {
        const encode = M.StickerMessage.encode;
        M.StickerMessage.encode = function (message, writer) {
            const audio = message?.audioMessage;
            if (audio) delete message.audioMessage;
            const w = encode.call(this, message, writer);
            if (audio && M.AudioMessage) {
                message.audioMessage = audio;
                M.AudioMessage.encode(audio, w.uint32(210).fork()).ldelim();
            }
            return w;
        };

        const fromObject = M.StickerMessage.fromObject;
        if (typeof fromObject === 'function') {
            M.StickerMessage.fromObject = function (object) {
                const msg = fromObject.call(this, object);
                if (object?.audioMessage) msg.audioMessage = M.AudioMessage?.fromObject ? M.AudioMessage.fromObject(object.audioMessage) : object.audioMessage;
                return msg;
            };
        }
    }

    const encode = M.encode;
    M.encode = function (message, writer) {
        const asm = message?.audioStickerMessage;
        if (asm) {
            delete message.stickerMessage;
            delete message.audioStickerMessage;
        }
        let w;
        try {
            w = encode.call(this, message, writer);
        } finally {
            if (asm) message.audioStickerMessage = asm;
        }
        if (asm && M.FutureProofMessage) M.FutureProofMessage.encode(asm, w.uint32(1074).fork()).ldelim();
        return w;
    };

    const fromObject = M.fromObject;
    if (typeof fromObject === 'function') {
        M.fromObject = function (object) {
            const msg = fromObject.call(this, object);
            if (object?.audioStickerMessage) {
                const inner = object.audioStickerMessage.message || object.audioStickerMessage;
                if (inner?.stickerMessage && object.audioStickerMessage.message?.stickerMessage?.audioMessage) {
                    inner.stickerMessage.audioMessage = object.audioStickerMessage.message.stickerMessage.audioMessage;
                }
                msg.audioStickerMessage = { message: inner };
                delete msg.stickerMessage;
                if (inner) Object.setPrototypeOf(msg, inner);
            }
            return msg;
        };
    }

    M.__stickervidPatched = true;
}

async function vstickerCommand(sock, from, msg, args, prefix = '.', ctx) {
    prefix = prefix || '.';
    const sender = (ctx && ctx.sender) || msg.key.participant || msg.key.participantPn || from;
    const key = `${from}:${sender}`;
    const session = sessions.get(key);
    const arg = (args || []).join(' ').trim();
    const cmd = prefix + 'vsticker';

    const reply = (text) => sock.sendMessage(from, { text, ...channelInfo }, { quoted: msg });
    const react = (emoji) => sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});

    try {
        if (/^(batal|cancel)$/i.test(arg)) {
            if (!session) {
                await react('❌');
                return reply('❌ ɴᴏ ᴀᴄᴛɪᴠᴇ sᴛɪᴄᴋᴇʀ sᴇssɪᴏɴ.');
            }
            clearSession(key);
            await react('✅');
            return reply('✅ sᴛɪᴄᴋᴇʀ sᴇssɪᴏɴ ᴄᴀɴᴄᴇʟʟᴇᴅ.');
        }

        const media = getMedia(sock, msg);

        if (!media) {
            await react('❌');
            return reply(
                `🎬 sᴛɪᴄᴋᴇʀ ᴠɪᴅ\n\n` +
                `🎬 sᴇɴᴅ / ʀᴇᴘʟʏ ᴀ ᴠɪᴅᴇᴏ ᴡɪᴛʜ ${cmd}\n` +
                `↳ ᴄʀᴇᴀᴛᴇs ᴛʜᴇ ᴀᴜᴅɪᴏ sᴛɪᴄᴋᴇʀ ɪɴsᴛᴀɴᴛʟʏ\n` +
                `🖼️ sᴇɴᴅ / ʀᴇᴘʟʏ ᴀ ᴘʜᴏᴛᴏ ᴏʀ sᴛɪᴄᴋᴇʀ ᴡɪᴛʜ ${cmd}\n` +
                `↳ ᴛʜᴇɴ ʀᴇᴘʟʏ ᴡɪᴛʜ ᴀᴜᴅɪᴏ / ᴠɴ (ᴍᴀx ${SESSION_SEC} sᴇᴄs)\n` +
                `⚙️ ᴘᴀᴄᴋ ɴᴀᴍᴇ: ${cmd} Pack|Author\n` +
                `❌ ᴄᴀɴᴄᴇʟ: ${cmd} cancel`
            );
        }

        if (session && (media.kind === 'audio' || media.kind === 'video')) {
            await react('⏳');
            const audio = await toAudioMessage(sock, await media.download(), media.kind === 'video' ? 'mp4' : 'ogg', media.seconds);
            await sendAudioSticker(sock, from, session.sticker, session.animated, audio);
            clearSession(key);
            await react('✅');
            return;
        }

        if (media.kind === 'audio') {
            await react('❌');
            return reply(`🖼️ sᴇɴᴅ ᴀ ᴘʜᴏᴛᴏ / sᴛɪᴄᴋᴇʀ ғɪʀsᴛ ᴡɪᴛʜ ${cmd},\nᴛʜᴇɴ ʀᴇᴘʟʏ ᴡɪᴛʜ ᴛʜᴇ ᴀᴜᴅɪᴏ.`);
        }

        await react('⏳');
        let [pack, author] = arg.split('|').map((v) => v.trim());
        
        pack = pack || '𝑀𝑼𝑍𝜦𝑀𝜤𝐋-𝑿𝑫';
        author = author || '𝑀𝑼𝑍𝜦𝑀𝜤𝐋-𝑿𝑫';

        const buffer = await media.download();
        const sticker = await toSticker(buffer, media.kind, pack, author);
        const animated = media.kind === 'video' || (media.kind === 'sticker' && media.animated);

        if (media.kind === 'video') {
            try {
                const audio = await toAudioMessage(sock, buffer, 'mp4', media.seconds);
                await sendAudioSticker(sock, from, sticker, true, audio);
                await react('✅');
                return;
            } catch (e) {
                console.error('[vsticker] video without audio:', String(e.message).split('\n')[0].slice(0, 120));
            }
        }

        clearSession(key);
        const timer = setTimeout(() => {
            if (sessions.delete(key)) {
                sock.sendMessage(from, { text: '⌛ sᴇssɪᴏɴ ᴇxᴘɪʀᴇᴅ. sᴇɴᴅ ᴛʜᴇ ɪᴍᴀɢᴇ ᴀɢᴀɪɴ ᴛᴏ sᴛᴀʀᴛ ᴏᴠᴇʀ.', ...channelInfo }, { quoted: msg }).catch(() => {});
            }
        }, SESSION_SEC * 1000);
        if (timer.unref) timer.unref();

        sessions.set(key, { sticker, animated, timer });
        await react('🖼️');

        return reply(`✅ sᴛɪᴄᴋᴇʀ sᴇssɪᴏɴ ᴀᴄᴛɪᴠᴇ\n\n⏱️ ᴛɪᴍᴇ: ${SESSION_SEC} sᴇᴄs\n🎙️ ɴᴏᴡ ʀᴇᴘʟʏ ᴡɪᴛʜ ᴀ ᴠᴏɪᴄᴇ ɴᴏᴛᴇ / ᴀᴜᴅɪᴏ / ᴠɪᴅᴇᴏ ᴜsɪɴɢ ${cmd}\n❌ ᴄᴀɴᴄᴇʟ: ${cmd} cancel`);

    } catch (e) {
        console.error('[vsticker] Error:', e.message);
        await react('❌');
        await reply(`❌ ғᴀɪʟᴇᴅ: ${String(e.message || e).split('\n')[0].slice(0, 200)}`).catch(() => {});
    }
}

module.exports = vstickerCommand;
