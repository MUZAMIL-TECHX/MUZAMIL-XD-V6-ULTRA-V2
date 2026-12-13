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

const AXIOS_DEFAULTS = {
    timeout: 60000,
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*'
    }
};

// Arslan API
const ARSLAN_API_KEY = 'arslan_7ccc1216d18fe5f272eff3fb89ba235f';
const ARSLAN_MP3_API = 'https://arslan-apis.apps.mistral.run/download/ytmp3';

// ═══════════════════════════════════════════════════════════
//                    🛠️ HELPERS & VIP DESIGN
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
//                    🔍 SEARCH (yt-search)
// ═══════════════════════════════════════════════════════════
async function searchSong(query) {
    if (query.includes('youtube.com') || query.includes('youtu.be')) {
        return {
            title: 'YouTube Audio',
            url: query,
            thumbnail: 'https://i.postimg.cc/y6GV9P3H/file-000000004c307206bc366893b817568c-(1).png',
            timestamp: 'N/A',
            author: 'YouTube'
        };
    }

    const { videos } = await yts(query);
    if (!videos || videos.length === 0) throw new Error('No results');

    const v = videos[0];
    return {
        title: v.title,
        url: v.url,
        thumbnail: v.thumbnail,
        timestamp: v.timestamp,
        author: v.author?.name || 'Unknown'
    };
}

// ═══════════════════════════════════════════════════════════
//                    🚀 ARSLAN API DOWNLOADER (ONLY)
// ═══════════════════════════════════════════════════════════
async function getArslanDownload(youtubeUrl) {
    const apiUrl = `${ARSLAN_MP3_API}?url=${encodeURIComponent(youtubeUrl)}&apikey=${ARSLAN_API_KEY}`;

    const res = await axios.get(apiUrl, AXIOS_DEFAULTS);

    const r = res?.data?.result;
    if (res?.data?.status && r?.status && r?.download?.url) {
        return {
            download: r.download.url,
            title: r.metadata?.title,
            quality: r.metadata?.quality || '320k'
        };
    }

    throw new Error('Arslan API returned no download link');
}

// ═══════════════════════════════════════════════════════════
//                    📥 BUFFER DOWNLOAD
// ═══════════════════════════════════════════════════════════
async function downloadBuffer(url) {
    const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: 100 * 1024 * 1024,
        maxBodyLength: Infinity,
        decompress: false,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'audio/mpeg,audio/*,*/*;q=0.8',
            'Accept-Encoding': 'identity',
            'Connection': 'keep-alive'
        }
    });

    const buffer = Buffer.from(response.data);
    if (!buffer || buffer.length === 0) throw new Error('Empty buffer');
    return buffer;
}

// ═══════════════════════════════════════════════════════════
//                    🚀 MAIN PLAY COMMAND
// ═══════════════════════════════════════════════════════════
async function playCommand(sock, chatId, message) {
    try {
        await addReaction(sock, message, '🎧');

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

        const query = text.replace(/^\.(?:play|music|mp3|ytmp3|song)\b/i, '').trim();

        if (!query) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('🎧 ᴘʟᴀʏ ᴍᴜꜱɪᴄ', [
                    '📌 ᴜꜱᴀɢᴇ : .ᴘʟᴀʏ [ꜱᴏɴɢ ɴᴀᴍᴇ/ʟɪɴᴋ]',
                    '🔍 ᴇxᴀᴍᴘʟᴇ 1 : .ᴘʟᴀʏ ᴘᴀꜱᴏᴏʀɪ',
                    '🔍 ᴇxᴀᴍᴘʟᴇ 2 : .ᴘʟᴀʏ ʟᴇʟᴇɴᴀ',
                    '━━━━━━━━━━━━━━━━━━',
                    '⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ : ᴀʀꜱʟᴀɴ ᴀᴘɪ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // STEP 1: SEARCH
        await addReaction(sock, message, '🔍');

        let songData;
        try {
            songData = await searchSong(query);
        } catch (searchError) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('❌ ɴᴏ ᴛʀᴀᴄᴋꜱ', [
                    `🔍 ɴᴏ ᴛʀᴀᴄᴋ ꜰᴏᴜɴᴅ ꜰᴏʀ : ${query}`,
                    '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴋᴇʏᴡᴏʀᴅꜱ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // STEP 2: THUMBNAIL PREVIEW
        await addReaction(sock, message, '🖼️');

        try {
            await sock.sendMessage(chatId, {
                image: { url: songData.thumbnail },
                caption: box('🎧 ᴛʀᴀᴄᴋ ꜰᴏᴜɴᴅ', [
                    `📌 ᴛɪᴛʟᴇ : ${trim(songData.title, 38)}`,
                    `⏱️ ᴅᴜʀᴀᴛɪᴏɴ : ${songData.timestamp || 'N/A'}`,
                    `📺 ᴄʜᴀɴɴᴇʟ : ${trim(songData.author, 25)}`,
                    '━━━━━━━━━━━━━━━━━━',
                    '🎶 ᴘʀᴇᴘᴀʀɪɴɢ ᴛʀᴀᴄᴋ...'
                ]),
                ...channelInfo
            }, { quoted: message });
        } catch (thumbError) {
            console.error('Thumbnail error:', thumbError.message);
        }

        // STEP 3: DOWNLOAD VIA ARSLAN API
        await addReaction(sock, message, '📥');

        let audioBuffer = null;
        let finalTitle = songData.title;
        let lastError = null;

        try {
            const audioData = await getArslanDownload(songData.url);
            if (!audioData?.download) throw new Error('No download URL received');

            finalTitle = audioData.title || songData.title;
            audioBuffer = await downloadBuffer(audioData.download);

            if (!audioBuffer || audioBuffer.length === 0) {
                throw new Error('Downloaded buffer is empty');
            }
            console.log(`✅ Downloaded via Arslan API`);
        } catch (err) {
            lastError = err;
            console.log(`❌ Arslan API failed:`, err.message);
        }

        if (!audioBuffer) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('❌ ᴘʟᴀʏ ꜰᴀɪʟᴇᴅ', [
                    '🔴 ᴀᴘɪ ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ',
                    `⚠️ ${trim(lastError?.message || 'Unknown', 60)}`,
                    '💡 ᴛʀʏ ᴅɪꜰꜰᴇʀᴇɴᴛ ꜱᴏɴɢ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // STEP 4: SEND AUDIO DIRECTLY
        await sock.sendMessage(chatId, {
            audio: audioBuffer,
            mimetype: 'audio/mpeg',
            fileName: `${finalTitle.replace(/[^\w\s-]/g, '')}.mp3`,
            ptt: false,
            ...channelInfo
        }, { quoted: message });

        await addReaction(sock, message, '✅');

    } catch (error) {
        console.error('Play error:', error);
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

module.exports = playCommand;
