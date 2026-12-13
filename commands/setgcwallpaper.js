'use strict';

const { proto, downloadMediaMessage, encryptedStream } = require('@whiskeysockets/baileys');
const fs = require('fs');
const path = require('path');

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

// ══════════════════════════════════════════════════════════════
//  SETUP & PATCHING (Runs once when file loads)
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

function __stThemePatchServerFile() {
    try {
        const _main = require.resolve('@whiskeysockets/baileys');
        const _send = path.join(path.dirname(_main), 'Socket', 'messages-send.js');
        let _src = fs.readFileSync(_send, 'utf8');
        const _branchNeedle = "return 'chat_theme';";
        if (_src.includes(_branchNeedle)) return 'present';
        
        const _branch14 = "        if (message.protocolMessage && message.protocolMessage.type === 34) {\n            return 'chat_theme';\n        }\n";
        const _anchor14 = "    const getMediaType = (message) => {\n        if (message.imageMessage) {";
        const _branchVan = "    if (message.protocolMessage && message.protocolMessage.type === 34) {\n      return 'chat_theme';\n    }\n";
        const _anchorVan = "  const getMediaType = message => {\n    if (message.imageMessage) {";
        
        if (_src.includes(_anchor14)) {
            _src = _src.replace(_anchor14, "    const getMediaType = (message) => {\n" + _branch14 + "        if (message.imageMessage) {");
        } else if (_src.includes(_anchorVan)) {
            _src = _src.replace(_anchorVan, "  const getMediaType = message => {\n" + _branchVan + "    if (message.imageMessage) {");
        } else {
            return 'failed: getMediaType anchor not found';
        }
        
        fs.writeFileSync(_send, _src);
        if (!fs.readFileSync(_send, 'utf8').includes(_branchNeedle)) return 'failed: write did not stick';
        return 'patched';
    } catch (e) { return 'failed: ' + (e && e.message ? e.message : String(e)); }
}

function __stWallpaperFixMappings() {
    try {
        const _b = require('@whiskeysockets/baileys');
        const _hk = _b.MEDIA_HKDF_KEY_MAPPING;
        const _pm = _b.MEDIA_PATH_MAP;
        if (_hk && _hk['chat-wallpaper-image'] == null) _hk['chat-wallpaper-image'] = 'Chat Wallpaper';
        if (_pm && _pm['chat-wallpaper-image'] == null) _pm['chat-wallpaper-image'] = '/mms/image';
    } catch {}
}

// Run patches on load
try { _stThemePatchProto(proto); } catch {}
globalThis.__stThemeServerPatch = __stThemePatchServerFile();

// ══════════════════════════════════════════════════════════════
//  MAIN COMMAND
// ══════════════════════════════════════════════════════════════
async function setgcwallpaperCommand(sock, from, msg, args, prefix = '.', ctx) {
    prefix = prefix || '.';
    const reply = (text) => sock.sendMessage(from, { text, ...channelInfo }, { quoted: msg });
    const react = (emoji) => sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});
    const cmd = prefix + 'setgcwallpaper';
    const isOwner = (ctx && ctx.isOwner) || msg.key.fromMe;

    if (!isOwner) {
        await react('❌');
        return reply('❌ ᴛʜɪs ᴄᴏᴍᴍᴀɴᴅ ɪs ғᴏʀ ᴛʜᴇ ʙᴏᴛ ᴏᴡɴᴇʀ ᴏɴʟʏ.');
    }

    // Check if server patch was applied but needs restart
    if (globalThis.__stThemeServerPatch === 'patched') {
        await react('⚠️');
        await reply('⚠️ sᴇʀᴠᴇʀ ᴘᴀᴛᴄʜ ɪɴsᴛᴀʟʟᴇᴅ — ʀᴇsᴛᴀʀᴛɪɴɢ ᴛʜᴇ ʙᴏᴛ ᴏɴᴄᴇ.\n\n⚠️ ᴘʟᴇᴀsᴇ ᴡᴀɪᴛ 20 sᴇᴄᴏɴᴅs ᴀɴᴅ ʀᴜɴ ᴛʜᴇ ᴄᴏᴍᴍᴀɴᴅ ᴀɢᴀɪɴ.');
        setTimeout(() => { try { process.exit(0); } catch {} }, 1500);
        return;
    }

    try {
        const _ctx = msg.message?.extendedTextMessage?.contextInfo || 
                     msg.message?.imageMessage?.contextInfo || 
                     msg.message?.videoMessage?.contextInfo;
        const _qm = _ctx && _ctx.quotedMessage;
        
        let _media = null;

        if (_qm && (_qm.imageMessage || _qm.stickerMessage)) {
            const _quoted = {
                key: { remoteJid: msg.key.remoteJid, id: _ctx.stanzaId, participant: _ctx.participant, remoteJidAlt: msg.key.remoteJidAlt },
                message: _qm
            };
            await react('⏳');
            const _buf = await downloadMediaMessage(_quoted, 'buffer', {}, { logger: console });
            if (!Buffer.isBuffer(_buf) || _buf.length === 0) {
                await react('❌');
                return reply('❌ ᴄᴏᴜʟᴅ ɴᴏᴛ ᴅᴏᴡɴʟᴏᴀᴅ ᴛʜᴀᴛ ɪᴍᴀɢᴇ.');
            }
            _media = _buf;
        } else if (args[0] && /^https?:\/\//i.test(args[0])) {
            await react('⏳');
            _media = { url: args[0] };
        } else {
            await react('❌');
            return reply(`🖼️ *ɢᴄ ᴡᴀʟʟᴘᴀᴘᴇʀ*\n\nʀᴇᴘʟʏ ᴛᴏ ᴀɴ ɪᴍᴀɢᴇ ᴡɪᴛʜ ${cmd}\nᴏʀ sᴇɴᴅ ${cmd} <ᴜʀʟ>`);
        }
        
        __stWallpaperFixMappings();
        if (typeof encryptedStream !== 'function') {
            await react('❌');
            return reply('❌ ᴛʜɪs ʙᴀɪʟᴇʏs ᴠᴇʀsɪᴏɴ ʜᴀs ɴᴏ ᴇɴᴄʀʏᴘᴛᴇᴅSᴛʀᴇᴀᴍ.');
        }
        
        const _enc = await encryptedStream(_media, 'chat-wallpaper-image', { logger: sock.logger || console });
        let _directPath = null;
        try {
            const _up = await sock.waUploadToServer(_enc.encFilePath, { mediaType: 'chat-wallpaper-image', fileEncSha256B64: _enc.fileEncSha256.toString('base64') });
            _directPath = _up && _up.directPath;
        } finally {
            fs.promises.unlink(_enc.encFilePath).catch(() => {});
        }
        
        if (!_directPath) {
            await react('❌');
            return reply('❌ ᴡᴀʟʟᴘᴀᴘᴇʀ ᴜᴘʟᴏᴀᴅ ғᴀɪʟᴇᴅ.');
        }

        await sock.relayMessage(from, {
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
        }, { additionalAttributes: { type: 'media' } });

        await react('✅');
        return reply('✅ ᴡᴀʟʟᴘᴀᴘᴇʀ sᴇᴛ ғᴏʀ ᴇᴠᴇʀʏᴏɴᴇ ɪɴ ᴛʜɪs ᴄʜᴀᴛ.');

    } catch (e) {
        await react('❌');
        return reply('❌ ᴡᴀʟʟᴘᴀᴘᴇʀ ғᴀɪʟᴇᴅ: ' + (e && e.message ? e.message : String(e)));
    }
}

module.exports = setgcwallpaperCommand;
