const axios = require('axios');
const yts = require('yt-search');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { pipeline } = require('stream/promises');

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
        console.error('Reaction error:', error.message);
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
    const searchQuery = hasDramaKeyword ? query : `${query} drama full episode`;

    const { videos } = await yts(searchQuery);
    if (!videos || videos.length === 0) throw new Error('No results');

    const v = videos[0];
    return {
        title: v.title || 'Unknown Drama',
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
async function getArslanData(youtubeUrl, fallbackTitle) {
    const key = getRandomArslanKey();
    const apiUrl = `${ARSLAN_VIDEO_API}?url=${encodeURIComponent(youtubeUrl)}&apikey=${key}`;

    const response = await axios.get(apiUrl, {
        timeout: 30000,
        headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    const r = response?.data?.result;
    if (response?.data?.status && r?.status && r?.download?.url) {
        let directUrl = r.download.url;
        if (!directUrl.includes('cms_redirect=yes')) {
            directUrl += directUrl.includes('?') ? '&cms_redirect=yes' : '?cms_redirect=yes';
        }
        return {
            title: r.metadata?.title || r.title || fallbackTitle,
            downloadUrl: directUrl,
            quality: r.metadata?.quality || '360p'
        };
    }
    throw new Error('Arslan API failed');
}

// ═══════════════════════════════════════════════════════════
//            🎬 VAJIRA API (FALLBACK)
// ═══════════════════════════════════════════════════════════
async function getVajiraData(youtubeUrl, fallbackTitle) {
    const apiUrl = `${VAJIRA_API_BASE}${encodeURIComponent(youtubeUrl)}`;
    const response = await axios.get(apiUrl, {
        timeout: 30000,
        headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    const data = response?.data?.data;
    if (!response?.data?.success || !data?.download?.url) {
        throw new Error('Vajira API failed');
    }

    return {
        title: data.title || fallbackTitle,
        downloadUrl: data.download.url,
        quality: data.download.quality || '360p'
    };
}

// ═══════════════════════════════════════════════════════════
//            📥 STREAM DOWNLOAD TO TEMP FILE
// ═══════════════════════════════════════════════════════════
async function downloadToTempFile(url) {
    const tempPath = path.join(os.tmpdir(), `drama_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`);

    const response = await axios.get(url, {
        responseType: 'stream',
        timeout: 180000,
        maxRedirects: 10,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Accept': 'video/mp4,video/*,*/*;q=0.8',
            'Referer': 'https://www.youtube.com/',
            'Origin': 'https://www.youtube.com'
        }
    });

    const contentType = (response.headers['content-type'] || '').toLowerCase();
    if (contentType.includes('text/html') || contentType.includes('application/json')) {
        response.data.destroy();
        throw new Error(`Invalid content-type: ${contentType}`);
    }

    await pipeline(response.data, fs.createWriteStream(tempPath));

    const stats = fs.statSync(tempPath);
    if (!stats || stats.size < 10240) {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
        throw new Error('Downloaded file is empty or too small');
    }

    return { tempPath, sizeBytes: stats.size };
}

// ═══════════════════════════════════════════════════════════
//                    🚀 MAIN DRAMA COMMAND
// ═══════════════════════════════════════════════════════════
async function dramaCommand(sock, chatId, message) {
    let tempFilePath = null;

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

        // STEP 1: SMART SEARCH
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

        // STEP 2: GET VIDEO LINK (ARSLAN → VAJIRA)
        let mediaData = null;

        try {
            mediaData = await getArslanData(videoData.url, videoData.title);
            console.log(`✅ Arslan API success (${mediaData.quality})`);
        } catch (arslanError) {
            console.log('❌ Arslan failed:', arslanError.message);
            try {
                mediaData = await getVajiraData(videoData.url, videoData.title);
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

        if (!mediaData?.downloadUrl) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('❌ ɴᴏ ᴠɪᴅᴇᴏ ᴜʀʟ', [
                    '🔴 ᴠɪᴅᴇᴏ ʟɪɴᴋ ɴᴏᴛ ꜰᴏᴜɴᴅ',
                    '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴅʀᴀᴍᴀ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        const safeTitle = (mediaData.title || videoData.title || 'drama')
            .replace(/[^\w\s-]/g, '')
            .trim() || 'drama';

        // STEP 3: THUMBNAIL + START DOWNLOAD
        await addReaction(sock, message, '🖼️');

        const downloadPromise = downloadToTempFile(mediaData.downloadUrl);

        if (videoData.thumbnail) {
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
        }

        // STEP 4: AWAIT FILE DOWNLOAD
        await addReaction(sock, message, '📥');

        const downloaded = await downloadPromise;
        tempFilePath = downloaded.tempPath;
        const sizeMB = downloaded.sizeBytes / (1024 * 1024);

        const captionText = box('✅ ᴅʀᴀᴍᴀ ʀᴇᴀᴅʏ', [
            `📌 ᴛɪᴛʟᴇ : ${trim(mediaData.title, 30)}`,
            `📏 sɪᴢᴇ : ${sizeMB.toFixed(1)} MB`,
            `🎞️ ǫᴜᴀʟɪᴛʏ : ${mediaData.quality || '360p'}`,
            `⚡ ᴍᴏᴅᴇ : ${sizeMB > 60 ? 'ᴅᴏᴄᴜᴍᴇɴᴛ (>60MB)' : 'ᴜʟᴛʀᴀ ꜰᴀꜱᴛ'}`
        ]);

        // STEP 5: SEND VIA BAILEYS (60MB+ as document so WhatsApp doesn't reject)
        if (sizeMB > 60) {
            await sock.sendMessage(chatId, {
                document: { url: tempFilePath },
                mimetype: 'video/mp4',
                fileName: `${safeTitle}.mp4`,
                caption: captionText,
                ...channelInfo
            }, { quoted: message });
        } else {
            await sock.sendMessage(chatId, {
                video: { url: tempFilePath },
                mimetype: 'video/mp4',
                fileName: `${safeTitle}.mp4`,
                caption: captionText,
                ...channelInfo
            }, { quoted: message });
        }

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
    } finally {
        if (tempFilePath && fs.existsSync(tempFilePath)) {
            fs.unlink(tempFilePath, (err) => {
                if (err) console.error('Temp file cleanup error:', err.message);
            });
        }
    }
}

module.exports = dramaCommand;
