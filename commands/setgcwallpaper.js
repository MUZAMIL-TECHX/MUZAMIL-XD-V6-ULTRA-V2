'use strict';

const { proto, generateWAMessageFromContent, downloadMediaMessage, encryptedStream } = require('@whiskeysockets/baileys');
const fs = require('fs');

// ═══════════════════════════════════════════════════════════
//                    🎯 CHANNEL INFO (MUZAMIL-XD)
// ═══════════════════════════════════════════════════════════
const channelInfo = {
    contextInfo: {
        forwardingScore: 1,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
            newsletterJid: '120363426106687970@newsletter',
            newsletterName: 'MUZAMIL-XD',
            serverMessageId: -1
        }
    }
};

// ══════════════════════════════════════════════════════════════
//  🛠️ PROTOCOL PATCH (Zaroori hai wallpaper serialize karne ke liye)
// ══════════════════════════════════════════════════════════════
function _stThemePatchProto(p) {
    const M = p && p.Message;
    if (!M || M.__stThemePatched) return;
    const PM = M.ProtocolMessage;
    if (PM) {
        if (PM.Type && PM.Type.CHAT_THEME_SETTING == null) {
            PM.Type.CHAT_THEME_SETTING = 34;
            PM.Type[34] = 'CHAT_THEME_SETTING';
        }
        if (typeof PM.encode === 'function') {
            const prevPMEncode = PM.encode;
            PM.encode = function (message, writer) {
                const cts = message && message.chatThemeSetting;
                if (cts && Object.prototype.hasOwnProperty.call(message, 'chatThemeSetting')) delete message.chatThemeSetting;
                const w = prevPMEncode.call(this, message, writer);
                if (cts) {
                    message.chatThemeSetting = cts;
                    const sub = w.uint32(242).fork();
                    if (cts.settingTimestampMs != null) sub.uint32(8).int64(cts.settingTimestampMs);
                    if (cts.clearTheme) sub.uint32(16).bool(true);
                    if (cts.colorSchemeId) sub.uint32(26).string(cts.colorSchemeId);
                    if (cts.solidColor) {
                        const sc = sub.uint32(90).fork();
                        if (cts.solidColor.backgroundLightArgb != null) sc.uint32(13).fixed32(cts.solidColor.backgroundLightArgb >>> 0);
                        if (cts.solidColor.backgroundDarkArgb != null) sc.uint32(21).fixed32(cts.solidColor.backgroundDarkArgb >>> 0);
                        if (cts.solidColor.isDoodleEnabled != null) sc.uint32(24).bool(!!cts.solidColor.isDoodleEnabled);
                        sc.ldelim();
                    }
                    if (cts.customImage) {
                        const ci = sub.uint32(106).fork();
                        if (cts.customImage.directPath) ci.uint32(10).string(cts.customImage.directPath);
                        if (cts.customImage.mediaKey) ci.uint32(18).bytes(cts.customImage.mediaKey);
                        if (cts.customImage.fileEncSha256) ci.uint32(26).bytes(cts.customImage.fileEncSha256);
                        if (cts.customImage.fileSha256) ci.uint32(34).bytes(cts.customImage.fileSha256);
                        if (cts.customImage.dimLevel != null) ci.uint32(45).float(cts.customImage.dimLevel);
                        ci.ldelim();
                    }
                    sub.ldelim();
                }
                return w;
            };
        }
    }
    M.__stThemePatched = true;
}

try { _stThemePatchProto(proto); } catch {}

function __stWallpaperFixMappings() {
    try {
        const _b = require('@whiskeysockets/baileys');
        const _hk = _b.MEDIA_HKDF_KEY_MAPPING;
        const _pm = _b.MEDIA_PATH_MAP;
        if (_hk && _hk['chat-wallpaper-image'] == null) _hk['chat-wallpaper-image'] = 'Chat Wallpaper';
        if (_pm && _pm['chat-wallpaper-image'] == null) _pm['chat-wallpaper-image'] = '/mms/image';
    } catch {}
}

// ══════════════════════════════════════════════════════════════
//  🚀 MAIN COMMAND
// ══════════════════════════════════════════════════════════════
async function setgcwallpaperCommand(sock, from, msg, args, prefix = '.', ctx) {
    const reply = (text) => sock.sendMessage(from, { text, ...channelInfo }, { quoted: msg });
    
    try {
        await sock.sendMessage(from, { react: { text: '⏳', key: msg.key } });

        // Check if user replied to an image
        const _ctx = msg.message?.extendedTextMessage?.contextInfo;
        const _qm = _ctx?.quotedMessage;

        if (!_qm || !_qm.imageMessage) {
            await sock.sendMessage(from, { react: { text: '❌', key: msg.key } });
            return reply('🖼️ *ɢᴄ ᴡᴀʟʟᴘᴀᴘᴇʀ*\n\n▸ ʀᴇᴘʟʏ ᴛᴏ ᴀɴ ɪᴍᴀɢᴇ ᴡɪᴛʜ `.setgcwallpaper`');
        }

        // Download Image
        const _quoted = {
            key: { remoteJid: msg.key.remoteJid, id: _ctx.stanzaId, participant: _ctx.participant },
            message: _qm
        };
        const _media = await downloadMediaMessage(_quoted, 'buffer', {}, { logger: console });
        
        if (!Buffer.isBuffer(_media) || _media.length === 0) {
            await sock.sendMessage(from, { react: { text: '❌', key: msg.key } });
            return reply('❌ ᴄᴏᴜʟᴅ ɴᴏᴛ ᴅᴏᴡɴʟᴏᴀᴅ ᴛʜᴀᴛ ɪᴍᴀɢᴇ.');
        }

        __stWallpaperFixMappings();
        if (typeof encryptedStream !== 'function') {
            await sock.sendMessage(from, { react: { text: '❌', key: msg.key } });
            return reply('❌ ᴛʜɪs ʙᴀɪʟᴇʏs ᴠᴇʀsɪᴏɴ ʜᴀs ɴᴏ ᴇɴᴄʀʏᴘᴛᴇᴅSᴛʀᴇᴀᴍ.');
        }

        // Encrypt & Upload
        const _enc = await encryptedStream(_media, 'chat-wallpaper-image', { logger: sock.logger || console });
        let _directPath = null;
        try {
            const _up = await sock.waUploadToServer(_enc.encFilePath, { mediaType: 'chat-wallpaper-image', fileEncSha256B64: _enc.fileEncSha256.toString('base64') });
            _directPath = _up && _up.directPath;
        } finally {
            fs.promises.unlink(_enc.encFilePath).catch(() => {});
        }

        if (!_directPath) {
            await sock.sendMessage(from, { react: { text: '❌', key: msg.key } });
            return reply('❌ ᴡᴀʟʟᴘᴀᴘᴇʀ ᴜᴘʟᴏᴀᴅ ғᴀɪʟᴇᴅ.');
        }

        // 🆕 ASLI LOGIC: FutureProofMessage (Iske bina WhatsApp change nahi karega)
        const themeMsg = generateWAMessageFromContent(from, {
            protocolMessage: {
                type: 34,
                chatThemeSetting: {
                    settingTimestampMs: Date.now(),
                    customImage: { 
                        directPath: _directPath, 
                        mediaKey: _enc.mediaKey, 
                        fileEncSha256: _enc.fileEncSha256, 
                        fileSha256: _enc.fileSha256, 
                        dimLevel: 0 
                    }
                }
            }
        }, { userJid: sock.user.id });

        await sock.relayMessage(from, {
            futureProofMessage: {
                message: themeMsg.message.protocolMessage
            }
        }, { messageId: themeMsg.key.id, additionalAttributes: { type: 'media' } });

        // Success
        await sock.sendMessage(from, { react: { text: '✅', key: msg.key } });
        return reply('✅ ᴡᴀʟʟᴘᴀᴘᴇʀ sᴇᴛ ғᴏʀ ᴇᴠᴇʀʏᴏɴᴇ ɪɴ ᴛʜɪs ᴄʜᴀᴛ.');

    } catch (error) {
        console.error('Wallpaper error:', error);
        await sock.sendMessage(from, { react: { text: '❌', key: msg.key } }).catch(() => {});
        return reply(`❌ ᴡᴀʟʟᴘᴀᴘᴇʀ ғᴀɪʟᴇᴅ: ${String(error.message || error).slice(0, 100)}`);
    }
}

module.exports = setgcwallpaperCommand;
