'use strict';

const axios = require('axios');

// ═══════════════════════════════════════════════════════════
//                    🎯 CHANNEL INFO & CONFIG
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

const PAIR_IMAGE_URL = 'https://i.ibb.co/SXX93848/file-00000000d2388211b6cb8b6633c99700.png';
const API_BASE = 'https://muzamil-xd-v6-ultra-v2-production-42588dba.up.railway.app/code';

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

// ═══════════════════════════════════════════════════════════
//                    🚀 MAIN GETCODE COMMAND
// ═══════════════════════════════════════════════════════════
async function getcodeCommand(sock, chatId, message, args) {
    try {
        await addReaction(sock, message, '⏳');

        const text = args.join(' ').trim();
        
        // 1. If no number provided, send guide
        if (!text) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('ɢᴇᴛ ᴄᴏᴅᴇ', [
                    '📌 ᴜꜱᴀɢᴇ : .ɢᴇᴛᴄᴏᴅᴇ [ʙᴏᴛ ɴᴜᴍʙᴇʀ]',
                    '🔍 ᴇxᴀᴍᴘʟᴇ : .ɢᴇᴛᴄᴏᴅᴇ 923183928892'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // 2. Clean the number (remove +, -, spaces)
        const cleanNumber = text.replace(/[^0-9]/g, '');

        if (cleanNumber.length < 10) {
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('ɪɴᴠᴀʟɪᴅ ɴᴜᴍʙᴇʀ', [
                    '❌ ᴘʟᴇᴀꜱᴇ ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ɴᴜᴍʙᴇʀ',
                    '💡 ᴜꜱᴇ ᴄᴏᴜɴᴛʀʏ ᴄᴏᴅᴇ (ᴇ.ɢ 92...)'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // 3. Call the API
        const apiUrl = `${API_BASE}?number=${cleanNumber}`;
        let code = null;
        
        try {
            const response = await axios.get(apiUrl, { timeout: 15000 });
            if (response.data && response.data.status === 'success') {
                code = response.data.code;
            } else {
                throw new Error(response.data?.message || 'Failed to generate code');
            }
        } catch (apiError) {
            console.error('API Error:', apiError.message);
            await addReaction(sock, message, '❌');
            return await sock.sendMessage(chatId, {
                text: box('ᴀᴘɪ ᴇʀʀᴏʀ', [
                    '🔴 ᴄᴏᴜʟᴅ ɴᴏᴛ ɢᴇɴᴇʀᴀᴛᴇ ᴄᴏᴅᴇ',
                    '💡 ᴛʀʏ ᴀɢᴀɪɴ ʟᴀᴛᴇʀ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        // 4. Send Success Message with Image
        await addReaction(sock, message, '✅');

        // Formatting caption exactly like the screenshot
        const caption = `📲 *HERE IS YOUR WHATSAPP PAIR CODE* 📲\n\n` +
                        `┃ \`${code}\`\n\n` +
                        `*POWERED BY MUZAMIL-XD*`;

        await sock.sendMessage(chatId, {
            image: { url: PAIR_IMAGE_URL },
            caption: caption,
            ...channelInfo
        }, { quoted: message });

    } catch (error) {
        console.error('GetCode Error:', error);
        await addReaction(sock, message, '❌');
        
        await sock.sendMessage(chatId, {
            text: box('ᴇʀʀᴏʀ', [
                '🔴 ꜱᴏᴍᴇᴛʜɪɴɢ ᴡᴇɴᴛ ᴡʀᴏɴɢ',
                '💡 ᴘʟᴇᴀꜱᴇ ᴛʀʏ ᴀɢᴀɪɴ'
            ]),
            ...channelInfo
        }, { quoted: message });
    }
}

module.exports = getcodeCommand;
