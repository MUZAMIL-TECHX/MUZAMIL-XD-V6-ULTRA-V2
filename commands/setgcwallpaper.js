'use strict';

const { proto, generateWAMessageFromContent, downloadMediaMessage, encryptedStream } = require('@whiskeysockets/baileys');
const fs = require('fs');

// ═══════════════════════════════════════════════════════════
//                    🎯 CHANNEL INFO (FORWARD ON)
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
//  PATCH PROTOCOL (Must run to avoid restart)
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
//  MAIN COMMAND
// ══════════════════════════════════════════════════════════════
async function setgcwallpaperCommand(sock, chatId, message, args) {
    try {
        // React processing
        await sock.sendMessage(chatId, { react: { text: '⏳', key: message.key } });

        // Check if user replied to an image
        const ctxInfo = message.message?.extendedTextMessage?.contextInfo || 
                        message.message?.imageMessage?.contextInfo || 
                        message.message?.videoMessage?.contextInfo;
        const quotedMsg = ctxInfo?.quotedMessage;

        if (!quotedMsg || !quotedMsg.imageMessage) {
            await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } });
            return sock.sendMessage(chatId, {
                text: '🖼️ *ɢᴄ ᴡᴀʟʟᴘᴀᴘᴇʀ*\n\n▸ ʀᴇᴘʟʏ ᴛᴏ ᴀɴ ɪᴍᴀɢᴇ ᴡɪᴛʜ `.setgcwallpaper`',
                ...channelInfo
            }, { quoted: message });
        }

        // Download the image
        const quoted = {
            key: { remoteJid: message.key.remoteJid, id: ctxInfo.stanzaId, participant: ctxInfo.participant },
            message: quotedMsg
        };
        const mediaBuffer = await downloadMediaMessage(quoted, 'buffer', {}, { logger: console });
        
        if (!Buffer.isBuffer(mediaBuffer) || mediaBuffer.length === 0) {
            await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } });
            return sock.sendMessage(chatId, { text: '❌ ᴄᴏᴜʟᴅ ɴᴏᴛ ᴅᴏᴡɴʟᴏᴀᴅ ɪᴍᴀɢᴇ.', ...channelInfo }, { quoted: message });
        }

        __stWallpaperFixMappings();
        if (typeof encryptedStream !== 'function') {
            await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } });
            return sock.sendMessage(chatId, { text: '❌ ᴛʜɪs ʙᴀɪʟᴇʏs ᴠᴇʀsɪᴏɴ ʜᴀs ɴᴏ ᴇɴᴄʀʏᴘᴛᴇᴅSᴛʀᴇᴀᴍ.', ...channelInfo }, { quoted: message });
        }

        // Encrypt & Upload Image
        const enc = await encryptedStream(mediaBuffer, 'chat-wallpaper-image', { logger: sock.logger || console });
        let directPath = null;
        try {
            const up = await sock.waUploadToServer(enc.encFilePath, { 
                mediaType: 'chat-wallpaper-image', 
                fileEncSha256B64: enc.fileEncSha256.toString('base64') 
            });
            directPath = up && up.directPath;
        } finally {
            fs.promises.unlink(enc.encFilePath).catch(() => {});
        }

        if (!directPath) {
            await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } });
            return sock.sendMessage(chatId, { text: '❌ ᴡᴀʟʟᴘᴀᴘᴇʀ ᴜᴘʟᴏᴀᴅ ғᴀɪʟᴇᴅ.', ...channelInfo }, { quoted: message });
        }

        // 🆕 NAYA LOGIC: FutureProofMessage to prevent restart
        const msg = generateWAMessageFromContent(chatId, {
            protocolMessage: {
                type: 34,
                chatThemeSetting: {
                    settingTimestampMs: Date.now(),
                    customImage: { 
                        directPath: directPath, 
                        mediaKey: enc.mediaKey, 
                        fileEncSha256: enc.fileEncSha256, 
                        fileSha256: enc.fileSha256, 
                        dimLevel: 0 
                    }
                }
            }
        }, { userJid: sock.user.id });

        await sock.relayMessage(chatId, {
            futureProofMessage: {
                message: msg.message.protocolMessage
            }
        }, { messageId: msg.key.id, additionalAttributes: { type: 'media' } });

        // Success React
        await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } });
        return sock.sendMessage(chatId, {
            text: '✅ ᴡᴀʟʟᴘᴀᴘᴇʀ sᴇᴛ ғᴏʀ ᴇᴠᴇʀʏᴏɴᴇ ɪɴ ᴛʜɪs ᴄʜᴀᴛ.',
            ...channelInfo
        }, { quoted: message });

    } catch (error) {
        console.error('Wallpaper error:', error);
        await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
        return sock.sendMessage(chatId, {
            text: `❌ ᴡᴀʟʟᴘᴀᴘᴇʀ ғᴀɪʟᴇᴅ: ${String(error.message || error).slice(0, 100)}`,
            ...channelInfo
        }, { quoted: message });
    }
}

module.exports = setgcwallpaperCommand;
