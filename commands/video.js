const axios = require('axios');

// ═══════════════════════════════════════════════════════════
//                    🎯 CHANNEL INFO (FORWARD OFF)
// ═══════════════════════════════════════════════════════════
const channelInfo = {
    contextInfo: {
        forwardingScore: 0,
        isForwarded: false
    }
};

// ═══════════════════════════════════════════════════════════
//            🔑 ARSLAN API KEYS (RANDOM ROTATION)
// ═══════════════════════════════════════════════════════════
const ARSLAN_KEYS = [
    'arslan_7ccc1216d18fe5f272eff3fb89ba235f',
    'arslan_dc08b29bac58382227c1fedb16052ffd',
    'arslan_181c5d4fdebe69eb45c64ac66698c04e'
];
const ARSLAN_VIDEO_API = 'https://arslan-apis.apps.mistral.run/download/ytmp4';

function getRandomArslanKey() {
    return ARSLAN_KEYS[Math.floor(Math.random() * ARSLAN_KEYS.length)];
}

// Vajira API (fallback)
const VAJIRA_API_BASE = 'https://vajiraofc-apis.vercel.app/api/ytmp4?apikey=VajiraOfc&url=';

// ═══════════════════════════════════════════════════════════
//                    🛠️ HELPERS
// ═══════════════════════════════════════════════════════════
async function addReaction(sock, message, emoji) {
    try {
        await sock.sendMessage(message.key.remoteJid, {
            react: { text: emoji, key: message.key }
        });
    } catch (error) {
        console.error('Reaction error:', error);
    }
}

// ⚡ NEW DESIGN FRAME
function box(title, lines = []) {
    let out = `┏━━━━━━━━━━━━━━━━━━━┓\n`;
    out += `┃  ${title}\n`;
    out += `┗━━━━━━━━━━━━━━━━━━━┛\n`;
    for (const l of lines) out += `  ▸ ${l}\n`;
    out += `\n┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄\n`;
    out += `   ⚡ 𝑀𝑼𝑍𝜦𝑀𝜤𝐋-𝑿𝑫 ⚡`;
    return out;
}

function trim(str, n) {
    if (!str) return 'Unknown';
    return str.length > n ? str.slice(0, n) + '...' : str;
}

// ═══════════════════════════════════════════════════════════
//                    🔍 SEARCH (yt-search)
// ═══════════════════════════════════════════════════════════
async function searchVideo(query) {
    const yts = require('yt-search');
    const { videos } = await yts(query);
    if (!videos || videos.length === 0) throw new Error('No results');

    const v = videos[0];
    return {
        title: v.title,
        url: v.url,
        videoId: v.videoId,
        thumbnail: v.thumbnail,
        timestamp: v.timestamp,
        views: v.views,
        author: v.author?.name || 'Unknown'
    };
}

// ═══════════════════════════════════════════════════════════
//            🚀 ARSLAN API DOWNLOADER (PRIMARY, 360p)
// ═══════════════════════════════════════════════════════════
async function getArslanData(youtubeUrl) {
    const key = getRandomArslanKey();
    const apiUrl = `${ARSLAN_VIDEO_API}?url=${encodeURIComponent(youtubeUrl)}&apikey=${key}`;

    const response = await axios.get(apiUrl, {
        timeout: 30000,
        headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    const r = response?.data?.result;
    if (response?.data?.status && r?.status && r?.download?.url) {
        return {
            title: r.metadata?.title,
            downloadUrl: r.download.url,
            quality: r.metadata?.quality || '360p'
        };
    }
    throw new Error('Arslan API failed');
}

// ═══════════════════════════════════════════════════════════
//            🎬 VAJIRA API (FALLBACK)
// ═══════════════════════════════════════════════════════════
async function getVajiraData(youtubeUrl) {
    const apiUrl = `${VAJIRA_API_BASE}${encodeURIComponent(youtubeUrl)}`;
    const response = await axios.get(apiUrl, {
        timeout: 30000,
        headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    if (!response.data.success || !response.data.data) {
        throw new Error('Vajira API failed');
    }

    return {
        title: response.data.data.title,
        downloadUrl: response.data.data.download?.url,
        quality: response.data.data.download?.quality || '360p'
    };
}

// ═══════════════════════════════════════════════════════════
//                    📥 BUFFER DOWNLOAD (ULTRA FAST)
// ═══════════════════════════════════════════════════════════
async function downloadBuffer(url) {
    const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        decompress: false,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'video/mp4,video/*,*/*;q=0.8',
            'Accept-Encoding': 'identity',
            'Connection': 'keep-alive'
        }
    });

    const buffer = Buffer.from(response.data);
    if (!buffer || buffer.length === 0) throw new Error('Empty buffer');
    return buffer;
}

// ═══════════════════════════════════════════════════════════
//                    🚀 MAIN VIDEO COMMAND
// ═══════════════════════════════════════════════════════════
async function videoCommand(sock, chatId, message) {
    try {
        await addReaction(sock, message, '🎬');

        const text = message.message?.conversation ||
                     message.message?.extendedTextMessage?.text || '';

        const query = text.replace(/^\.(?:video|vid|ytmp4)\b/i, '').trim();

        if (!query) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('🎬 ᴠɪᴅᴇᴏ ᴅʟ', [
                    '📌 ᴜsᴀɢᴇ : .ᴠɪᴅᴇᴏ [ɴᴀᴍᴇ/ʟɪɴᴋ]',
                    '🔍 ᴇxᴀᴍᴘʟᴇ 1 : .ᴠɪᴅᴇᴏ ᴘᴀsᴏᴏʀɪ',
                    '🔍 ᴇxᴀᴍᴘʟᴇ 2 : .ᴠɪᴅᴇᴏ ᴀᴛɪꜰ ᴀsʟᴀᴍ',
                    '━━━━━━━━━━━━━━━━━━',
                    '⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ : ᴀʀꜱʟᴀɴ ᴀᴘɪ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // ═══════════════════════════════════════
        // STEP 1: SEARCH
        // ═══════════════════════════════════════
        await addReaction(sock, message, '🔍');

        let videoData;
        try {
            videoData = await searchVideo(query);
        } catch (searchError) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('❌ ɴᴏ ʀᴇsᴜʟᴛs', [
                    `🔍 ɴᴏ ᴠɪᴅᴇᴏ ꜰᴏᴜɴᴅ ꜰᴏʀ : ${query}`,
                    '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴋᴇʏᴡᴏʀᴅs'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        await addReaction(sock, message, '⏳');

        // ═══════════════════════════════════════
        // STEP 2: GET VIDEO LINK (ARSLAN → VAJIRA FALLBACK)
        // ═══════════════════════════════════════
        let mediaData = null;

        // Try Arslan first (random key)
        try {
            mediaData = await getArslanData(videoData.url);
            console.log(`✅ Arslan API success (${mediaData.quality})`);
        } catch (arslanError) {
            console.log('❌ Arslan failed:', arslanError.message);

            // Fallback to Vajira
            try {
                const v = await getVajiraData(videoData.url);
                mediaData = {
                    title: v.title,
                    downloadUrl: v.downloadUrl,
                    quality: v.quality || '360p'
                };
                console.log(`✅ Vajira API success (fallback, ${mediaData.quality})`);
            } catch (vajiraError) {
                console.log('❌ Vajira also failed:', vajiraError.message);
                await addReaction(sock, message, '❌');
                return await sock.sendMessage(chatId, {
                    text: box('❌ ꜰᴀɪʟᴇᴅ', [
                        '🔴 ᴀᴘɪ ꜰᴀɪʟᴇᴅ',
                        '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴠɪᴅᴇᴏ'
                    ]),
                    ...channelInfo
                }, { quoted: message });
            }
        }

        // ═══════════════════════════════════════
        // STEP 3: THUMBNAIL + START DOWNLOAD
        // ═══════════════════════════════════════
        await addReaction(sock, message, '🖼️');

        if (!mediaData.downloadUrl) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('❌ ɴᴏ ᴠɪᴅᴇᴏ ᴜʀʟ', [
                    '🔴 ᴠɪᴅᴇᴏ ʟɪɴᴋ ɴᴏᴛ ꜰᴏᴜɴᴅ',
                    '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴠɪᴅᴇᴏ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // Start buffer download IN PARALLEL with thumbnail send
        const bufferPromise = downloadBuffer(mediaData.downloadUrl);

        // Send thumbnail (YouTube search se, kyunki Arslan response me thumbnail nahi)
        try {
            await sock.sendMessage(chatId, {
                image: { url: videoData.thumbnail },
                caption: box('🎬 ᴠɪᴅᴇᴏ ꜰᴏᴜɴᴅ', [
                    `📌 ᴛɪᴛʟᴇ : ${trim(mediaData.title, 38)}`,
                    `⏱️ ᴅᴜʀᴀᴛɪᴏɴ : ${videoData.timestamp || 'N/A'}`,
                    `📺 ᴄʜᴀɴɴᴇʟ : ${trim(videoData.author, 25)}`,
                    `📺 ǫᴜᴀʟɪᴛʏ : ${mediaData.quality || '360p'}`,
                    '━━━━━━━━━━━━━━━━━━',
                    '⚡ ᴜʟᴛʀᴀ ꜰᴀsᴛ ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ...'
                ]),
                ...channelInfo
            }, { quoted: message });
        } catch (thumbError) {
            console.error('Thumbnail error:', thumbError.message);
        }

        // ═══════════════════════════════════════
        // STEP 4: AWAIT BUFFER
        // ═══════════════════════════════════════
        await addReaction(sock, message, '📥');

        let videoBuffer;
        try {
            videoBuffer = await bufferPromise;
        } catch (bufferError) {
            console.error('Buffer failed:', bufferError.message);

            // Fallback: direct URL
            try {
                await sock.sendMessage(chatId, {
                    video: { url: mediaData.downloadUrl },
                    mimetype: 'video/mp4',
                    fileName: `${mediaData.title.replace(/[^\w\s-]/g, '')}.mp4`,
                    caption: box('✅ ᴠɪᴅᴇᴏ ʀᴇᴀᴅʏ', [
                        `📌 ᴛɪᴛʟᴇ : ${trim(mediaData.title, 30)}`,
                        `📺 ǫᴜᴀʟɪᴛʏ : ${mediaData.quality || '360p'}`,
                        '✅ sᴛᴀᴛᴜs : ᴅᴏᴡɴʟᴏᴀᴅᴇᴅ'
                    ]),
                    ...channelInfo
                }, { quoted: message });

                await addReaction(sock, message, '✅');
                return;
            } catch (urlError) {
                await addReaction(sock, message, '❌');
                return await sock.sendMessage(chatId, {
                    text: box('❌ ꜰᴀɪʟᴇᴅ', [
                        '🔴 ᴄᴏᴜʟᴅ ɴᴏᴛ ᴅᴏᴡɴʟᴏᴀᴅ',
                        '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴠɪᴅᴇᴏ'
                    ]),
                    ...channelInfo
                }, { quoted: message });
            }
        }

        // ═══════════════════════════════════════
        // STEP 5: SEND VIDEO
        // ═══════════════════════════════════════
        await sock.sendMessage(chatId, {
            video: videoBuffer,
            mimetype: 'video/mp4',
            fileName: `${mediaData.title.replace(/[^\w\s-]/g, '')}.mp4`,
            caption: box('✅ ᴠɪᴅᴇᴏ ʀᴇᴀᴅʏ', [
                `📌 ᴛɪᴛʟᴇ : ${trim(mediaData.title, 30)}`,
                `📏 sɪᴢᴇ : ${(videoBuffer.length / 1024 / 1024).toFixed(1)} MB`,
                `📺 ǫᴜᴀʟɪᴛʏ : ${mediaData.quality || '360p'}`,
                '⚡ ᴍᴏᴅᴇ : ᴜʟᴛʀᴀ ꜰᴀsᴛ'
            ]),
            ...channelInfo
        }, { quoted: message });

        await addReaction(sock, message, '✅');

    } catch (error) {
        console.error('Video error:', error);
        await addReaction(sock, message, '❌');

        let errorMsg = error.message || 'Unknown error';
        if (errorMsg.length > 80) errorMsg = errorMsg.substring(0, 80) + '...';

        await sock.sendMessage(chatId, {
            text: box('❌ ᴇʀʀᴏʀ', [
                `🔴 ${errorMsg}`,
                '💡 ᴘʟᴇᴀsᴇ ᴛʀʏ ᴀɢᴀɪɴ ʟᴀᴛᴇʀ'
            ]),
            ...channelInfo
        }, { quoted: message });
    }
}

module.exports = videoCommand;
