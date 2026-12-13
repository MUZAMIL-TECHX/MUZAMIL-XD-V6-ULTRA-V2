const axios = require('axios');
const yts = require('yt-search');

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

function box(title, lines = []) {
    let out = `╭━━━━━━━━━━━━━━━━━━╮\n`;
    out += `┃  ✦ ${title}\n`;
    out += `╰━━━━━━━━━━━━━━━━━━╯\n\n`;
    for (const l of lines) out += `▸ ${l}\n`;
    out += `\n━━━━━━━━━━━━━━━━━━━━\n`;
    out += `   👑 𝗕𝘆 : 𝑀𝑼𝑍𝜦𝑀𝜤𝐋-𝑿𝑫`;
    return out;
}

function trim(str, n) {
    if (!str) return 'Unknown';
    return str.length > n ? str.slice(0, n) + '...' : str;
}

// ═══════════════════════════════════════════════════════════
//                    🔍 DRAMA SEARCH (SMART)
// ═══════════════════════════════════════════════════════════
async function searchDrama(query) {
    const hasDramaKeyword = /drama|episode|ep\s*\d+|serial|ost|full\s*episode/i.test(query);

    let searchQuery = query;
    if (!hasDramaKeyword) {
        searchQuery = `${query} drama full episode`;
    }

    const { videos } = await yts(searchQuery);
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
//            🚀 ARSLAN API DOWNLOADER (PRIMARY)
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
        timeout: 180000,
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
//                    🚀 MAIN DRAMA COMMAND
// ═══════════════════════════════════════════════════════════
async function dramaCommand(sock, chatId, message) {
    try {
        await addReaction(sock, message, '📺');

        const messageContent =
            message.message?.ephemeralMessage?.message ||
            message.message?.viewOnceMessage?.message ||
            message.message?.viewOnceMessageV2?.message ||
            message.message;

        const text = (
            messageContent?.conversation ||
            messageContent?.extendedTextMessage?.text ||
            messageContent?.imageMessage?.caption ||
            messageContent?.videoMessage?.caption ||
            ''
        ).trim();

        const query = text.replace(/^\.drama\b/i, '').trim();

        if (!query) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('📺 ᴅʀᴀᴍᴀ ᴅʟ', [
                    '📌 ᴜꜱᴀɢᴇ : .ᴅʀᴀᴍᴀ [ɴᴀᴍᴇ/ᴇᴘ]',
                    '🔍 ᴇxᴀᴍᴘʟᴇ 1 : .ᴅʀᴀᴍᴀ ᴛᴇʀᴇ ʙɪɴ',
                    '🔍 ᴇxᴀᴍᴘʟᴇ 2 : .ᴅʀᴀᴍᴀ ᴛᴇʀᴇ ʙɪɴ ᴇᴘ 5',
                    '🔍 ᴇxᴀᴍᴘʟᴇ 3 : .ᴅʀᴀᴍᴀ ᴋᴀɪꜱɪ ᴛᴇʀɪ ᴋʜᴜᴅɢᴀʀᴢɪ',
                    '🔍 ᴇxᴀᴍᴘʟᴇ 4 : .ᴅʀᴀᴍᴀ ɪꜱʜǫ ʟᴏᴠᴇ ᴇᴘ 10',
                    '━━━━━━━━━━━━━━━━━━',
                    '💡 ᴛɪᴘ : ᴇᴘ ɴᴜᴍʙᴇʀ ʙʜɪ ʟɪᴋʜ ꜱᴀᴋᴛᴇ ʜᴏ',
                    '⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ : ᴀʀꜱʟᴀɴ ᴀᴘɪ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // ═══════════════════════════════════════
        // STEP 1: SMART SEARCH
        // ═══════════════════════════════════════
        await addReaction(sock, message, '🔍');

        let videoData;
        try {
            videoData = await searchDrama(query);
        } catch (searchError) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('❌ ɴᴏ ʀᴇꜱᴜʟᴛꜱ', [
                    `🔍 ɴᴏ ᴅʀᴀᴍᴀ ꜰᴏᴜɴᴅ ꜰᴏʀ : ${query}`,
                    '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ɴᴀᴍᴇ ᴏʀ ᴇᴘ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        await addReaction(sock, message, '⏳');

        // ═══════════════════════════════════════
        // STEP 2: GET VIDEO LINK (ARSLAN → VAJIRA)
        // ═══════════════════════════════════════
        let mediaData = null;

        try {
            mediaData = await getArslanData(videoData.url);
            console.log(`✅ Arslan API success (${mediaData.quality})`);
        } catch (arslanError) {
            console.log('❌ Arslan failed:', arslanError.message);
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
                        '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴅʀᴀᴍᴀ ᴏʀ ʟᴀᴛᴇʀ'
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
                    '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴅʀᴀᴍᴀ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // Start buffer download in background
        const bufferPromise = downloadBuffer(mediaData.downloadUrl);

        // Send thumbnail preview
        try {
            await sock.sendMessage(chatId, {
                image: { url: videoData.thumbnail },
                caption: box('📺 ᴅʀᴀᴍᴀ ꜰᴏᴜɴᴅ', [
                    `📌 ᴛɪᴛʟᴇ : ${trim(mediaData.title, 38)}`,
                    `⏱️ ᴅᴜʀᴀᴛɪᴏɴ : ${videoData.timestamp || 'N/A'}`,
                    `📺 ᴄʜᴀɴɴᴇʟ : ${trim(videoData.author, 25)}`,
                    `🎞️ ǫᴜᴀʟɪᴛʏ : ${mediaData.quality || '360p'}`,
                    '━━━━━━━━━━━━━━━━━━',
                    '⚡ ᴜʟᴛʀᴀ ꜰᴀꜱᴛ ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ...'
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

            try {
                await sock.sendMessage(chatId, {
                    video: { url: mediaData.downloadUrl },
                    mimetype: 'video/mp4',
                    fileName: `${mediaData.title.replace(/[^\w\s-]/g, '')}.mp4`,
                    caption: box('✅ ᴅʀᴀᴍᴀ ʀᴇᴀᴅʏ', [
                        `📌 ᴛɪᴛʟᴇ : ${trim(mediaData.title, 30)}`,
                        `🎞️ ǫᴜᴀʟɪᴛʏ : ${mediaData.quality || '360p'}`,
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
                        '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴅʀᴀᴍᴀ'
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
            caption: box('✅ ᴅʀᴀᴍᴀ ʀᴇᴀᴅʏ', [
                `📌 ᴛɪᴛʟᴇ : ${trim(mediaData.title, 30)}`,
                `📏 sɪᴢᴇ : ${(videoBuffer.length / 1024 / 1024).toFixed(1)} MB`,
                `🎞️ ǫᴜᴀʟɪᴛʏ : ${mediaData.quality || '360p'}`,
                '⚡ ᴍᴏᴅᴇ : ᴜʟᴛʀᴀ ꜰᴀꜱᴛ'
            ]),
            ...channelInfo
        }, { quoted: message });

        await addReaction(sock, message, '✅');

    } catch (error) {
        console.error('Drama error:', error);
        await addReaction(sock, message, '❌');

        let errorMsg = error.message || 'Unknown error';
        if (errorMsg.length > 80) errorMsg = errorMsg.substring(0, 80) + '...';

        await sock.sendMessage(chatId, {
            text: box('❌ ᴇʀʀᴏʀ', [
                `🔴 ${errorMsg}`,
                '💡 ᴘʟᴇᴀꜱᴇ ᴛʀʏ ᴀɢᴀɪɴ ʟᴀᴛᴇʀ'
            ]),
            ...channelInfo
        }, { quoted: message });
    }
}

module.exports = dramaCommand;
