'use strict';

const { proto, generateWAMessageFromContent, downloadMediaMessage, encryptedStream } = require('@whiskeysockets/baileys');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// ══════════════════════════════════════════════════════════════
//  SETUP & PATCHING (Runs once when file loads)
// ══════════════════════════════════════════════════════════════
const _stNormHex = (h) => {
    const COLORS = {
        red: 'FF0000', green: '00FF00', blue: '0000FF', yellow: 'FFFF00',
        orange: 'FF8000', pink: 'FF69B4', purple: '800080', black: '000000',
        white: 'FFFFFF', brown: 'A52A2A', grey: '808080', gray: '808080',
        cyan: '00FFFF', lime: '00FF00', gold: 'FFD700', silver: 'C0C0C0',
        maroon: '800000', navy: '000080', teal: '008080', magenta: 'FF00FF',
        violet: '8A2BE2', indigo: '4B0082', peach: 'FFDAB9', sky: '87CEEB',
        mint: '98FF98', coral: 'FF7F50', lavender: 'E6E6FA', crimson: 'DC143C',
        turquoise: '40E0D0'
    };
    const name = String(h || '').trim().toLowerCase();
    if (COLORS[name]) return '#' + COLORS[name] + 'FF';
    const s = name.replace(/^#/, '').toUpperCase();
    if (/^[0-9A-F]{6}$/.test(s)) return '#' + s + 'FF';
    if (/^[0-9A-F]{8}$/.test(s)) return '#' + s;
    return null;
};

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
//  HELPERS
// ══════════════════════════════════════════════════════════════
const __stThemeArgb = (name) => {
    const h = _stNormHex(name);
    if (!h) return null;
    return (0xFF000000 | parseInt(h.slice(1, 7), 16)) >>> 0;
};

const __stThemeRestartSoon = () => { setTimeout(() => { try { process.exit(0); } catch {} }, 1500); };
const __stThemeNeedRestart = () => globalThis.__stThemeServerPatch === 'patched';

const __stThemeSend = async (sock, jid, setting, reply, cmdText) => {
    _stThemePatchProto(proto);
    const _sp = globalThis.__stThemeServerPatch;
    
    if (_sp === 'patched') {
        if (reply) await reply('⚠️ sᴇʀᴠᴇʀ ᴘᴀᴛᴄʜ ɪɴsᴛᴀʟʟᴇᴅ — ʀᴇsᴛᴀʀᴛɪɴɢ ᴛʜᴇ ʙᴏᴛ ᴏɴᴄᴇ.\n\n⚠️ ᴘʟᴇᴀsᴇ ᴡᴀɪᴛ 20 sᴇᴄᴏɴᴅs ᴀɴᴅ ʀᴜɴ ᴛʜᴇ ᴄᴏᴍᴍᴀɴᴅ ᴀɢᴀɪɴ.');
        __stThemeRestartSoon();
        return 'restart';
    }
    if (typeof _sp === 'string' && _sp.indexOf('failed') === 0) {
        if (reply) await reply('❌ ᴛʜᴇ sᴇʀᴠᴇʀ ᴘᴀᴛᴄʜ ᴄᴏᴜʟᴅ ɴᴏᴛ ʙᴇ ᴀᴘᴘʟɪᴇᴅ.');
        return 'failed';
    }
    
    // 🆕 NAYA LOGIC: FutureProofMessage (Bina restart ke wallpaper lagane ke liye)
    if (setting.customImage) {
        const msg = generateWAMessageFromContent(jid, {
            protocolMessage: {
                type: 34,
                chatThemeSetting: Object.assign({ settingTimestampMs: Date.now() }, setting)
            }
        }, { userJid: sock.user.id });

        await sock.relayMessage(jid, {
            futureProofMessage: {
                message: msg.message.protocolMessage
            }
        }, { messageId: msg.key.id, additionalAttributes: { type: 'media' } });

    } else {
        // Solid color / clear theme ke liye purana tarika
        await sock.relayMessage(jid, {
            protocolMessage: { type: 34, chatThemeSetting: Object.assign({ settingTimestampMs: Date.now() }, setting) }
        }, { additionalAttributes: { type: 'media' } });
    }
    
    return 'sent';
};

// ══════════════════════════════════════════════════════════════
//  MAIN COMMAND
// ══════════════════════════════════════════════════════════════
async function themeCommand(sock, from, msg, args, prefix = '.', ctx) {
    prefix = prefix || '.';
    const sender = msg.key.participant || msg.key.participantPn || from;
    const cmdName = (ctx && ctx.commandName) ? ctx.commandName.toLowerCase() : 'theme';
    const isOwner = (ctx && ctx.isOwner) || msg.key.fromMe;
    
    const FOOTER = '\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ʀᴀʜᴍᴀɴ ᴛᴇᴄʜ';
    const reply = (text) => sock.sendMessage(from, { text: text + FOOTER }, { quoted: msg });
    const cmd = prefix + cmdName;

    if (!isOwner) return reply('❌ ᴛʜɪs ᴄᴏᴍᴍᴀɴᴅ ɪs ғᴏʀ ᴛʜᴇ ʙᴏᴛ ᴏᴡɴᴇʀ ᴏɴʟʏ.');

    const sub = (args[0] || '').toLowerCase();

    // ── THEME ──
    if (['theme', 'chattheme', 'wallcolor'].includes(cmdName)) {
        if (!sub || sub === 'list' || sub === 'help') {
            return reply(
                `🎨 *ᴄʜᴀᴛ ᴛʜᴇᴍᴇ*\n\n` +
                `${cmd} <ᴄᴏʟᴏᴜʀ> — sᴇᴛ ᴀ sᴏʟɪᴅ ʙᴀᴄᴋɢʀᴏᴜɴᴅ ᴄᴏʟᴏᴜʀ\n` +
                `${cmd} ᴏғғ — ʀᴇᴍᴏᴠᴇ ᴛʜᴇ ᴛʜᴇᴍᴇ\n\n` +
                `ᴄᴏʟᴏᴜʀs: ʀᴇᴅ, ʙʟᴜᴇ, ɢʀᴇᴇɴ, ʏᴇʟʟᴏᴡ, ᴏʀᴀɴɢᴇ, ᴘɪɴᴋ, ᴘᴜʀᴘʟᴇ, ʙʟᴀᴄᴋ, ᴡʜɪᴛᴇ, ʙʀᴏᴡɴ, ɢʀᴇʏ, ᴄʏᴀɴ, ʟɪᴍᴇ, ɢᴏʟᴅ, sɪʟᴠᴇʀ, ᴍᴀʀᴏᴏɴ, ɴᴀᴠʏ, ᴛᴇᴀʟ, ᴍᴀɢᴇɴᴛᴀ, ᴠɪᴏʟᴇᴛ, ɪɴᴅɪɢᴏ, ᴘᴇᴀᴄʜ, sᴋʏ, ᴍɪɴᴛ, ᴄᴏʀᴀʟ, ʟᴀᴠᴇɴᴅᴇʀ, ᴄʀɪᴍsᴏɴ, ᴛᴜʀǫᴜᴏɪsᴇ — ᴏʀ ʜᴇx ʟɪᴋᴇ FF0000\n\n` +
                `⚠️ *ɴᴏᴛᴇ:* ʙᴏᴛ ᴍᴜsᴛ ʙᴇ ɢʀᴏᴜᴘ ᴀᴅᴍɪɴ ғᴏʀ ᴛʜɪs ᴛᴏ ᴡᴏʀᴋ.`
            );
        }
        if (sub === 'off' || sub === 'clear' || sub === 'default') {
            const _sT = await __stThemeSend(sock, from, { clearTheme: true }, reply, cmd + ' off');
            if (_sT !== 'sent') return;
            return reply('✅ ᴛʜᴇᴍᴇ ᴄʟᴇᴀʀᴇᴅ. ʙᴀᴄᴋ ᴛᴏ ᴅᴇғᴀᴜʟᴛ.');
        }
        const argb = __stThemeArgb(sub);
        if (argb == null) return reply('❌ ᴜɴᴋɴᴏᴡɴ ᴄᴏʟᴏᴜʀ. ᴜsᴇ ' + cmd + ' ʟɪsᴛ.');
        const _sT = await __stThemeSend(sock, from, { solidColor: { backgroundLightArgb: argb, backgroundDarkArgb: argb, isDoodleEnabled: false } }, reply, cmd + ' ' + sub);
        if (_sT !== 'sent') return;
        return reply('✅ ʙᴀᴄᴋɢʀᴏᴜɴᴅ sᴇᴛ ᴛᴏ ' + sub + ' ғᴏʀ ᴇᴠᴇʀʏᴏɴᴇ ɪɴ ᴛʜɪs ᴄʜᴀᴛ.');
    }

    // ── BUBBLE COLOR ──
    if (['bubblecolor', 'chatbubble', 'bubblecolour'].includes(cmdName)) {
        const __stBubbles = { 
            blue: 'Default-Blue@Minimal', tonal: 'Default-Blue@Tonal@Minimal', emerald: 'Emerald@Minimal', 
            emeraldtonal: 'Emerald@Tonal@Minimal', pink: 'Pink@Minimal', red: 'Red@Minimal', 
            royal: 'Royal-Blue@Minimal', purple: 'Tyrian-Purple@Minimal', green: 'WhatsApp-Green@Minimal' 
        };
        if (!sub || sub === 'list' || sub === 'help') {
            return reply(`💬 *ʙᴜʙʙʟᴇ ᴄᴏʟᴏᴜʀ*\n\n${cmd} <ɴᴀᴍᴇ> — sᴇᴛ ʙᴜʙʙʟᴇs\n\n${Object.keys(__stBubbles).join(', ')}`);
        }
        const id = __stBubbles[sub];
        if (!id) return reply('❌ ᴜɴᴋɴᴏᴡɴ ʙᴜʙʙʟᴇ. ᴜsᴇ ' + cmd + ' ʟɪsᴛ.');
        const _sT = await __stThemeSend(sock, from, { colorSchemeId: id }, reply, cmd + ' ' + sub);
        if (_sT !== 'sent') return;
        return reply('✅ ʙᴜʙʙʟᴇ ᴄᴏʟᴏᴜʀ sᴇᴛ ᴛᴏ ' + sub + ' ғᴏʀ ᴇᴠᴇʀʏᴏɴᴇ.');
    }

    // ── WALLPAPER ──
    if (['wall', 'setwallpaper', 'chatwallpaper'].includes(cmdName)) {
        if (__stThemeNeedRestart()) {
            __stThemeRestartSoon();
            return reply('⚠️ sᴇʀᴠᴇʀ ᴘᴀᴛᴄʜ ɪɴsᴛᴀʟʟᴇᴅ — ʀᴇsᴛᴀʀᴛɪɴɢ ʙᴏᴛ.\n\n⚠️ ʀᴜɴ ᴀɢᴀɪɴ ɪɴ 20 sᴇᴄᴏɴᴅs.');
        }
        try {
            const _ctx = (msg.message && msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo) || 
                         (msg.message && msg.message.imageMessage && msg.message.imageMessage.contextInfo) || 
                         (msg.message && msg.message.videoMessage && msg.message.videoMessage.contextInfo);
            const _qm = _ctx && _ctx.quotedMessage;
            
            let _media = null;
            if (_qm && _qm.imageMessage) {
                const _quoted = {
                    key: { remoteJid: msg.key.remoteJid, id: _ctx.stanzaId, participant: _ctx.participant, remoteJidAlt: msg.key.remoteJidAlt },
                    message: _qm
                };
                const _buf = await downloadMediaMessage(_quoted, 'buffer', {}, { logger: console });
                if (!Buffer.isBuffer(_buf) || _buf.length === 0) return reply('❌ ᴄᴏᴜʟᴅ ɴᴏᴛ ᴅᴏᴡɴʟᴏᴀᴅ ᴛʜᴀᴛ ɪᴍᴀɢᴇ.');
                _media = _buf;
            } else if (args[0] && /^https?:\/\//i.test(args[0])) {
                _media = { url: args[0] };
            } else {
                return reply(`🖼️ *ᴡᴀʟʟᴘᴀᴘᴇʀ*\n\nʀᴇᴘʟʏ ᴛᴏ ᴀɴ ɪᴍᴀɢᴇ ᴡɪᴛʜ ${cmd}\nᴏʀ sᴇɴᴅ ${cmd} <ᴜʀʟ>`);
            }
            
            __stWallpaperFixMappings();
            if (typeof encryptedStream !== 'function') return reply('❌ ᴛʜɪs ʙᴀɪʟᴇʏs ᴠᴇʀsɪᴏɴ ʜᴀs ɴᴏ ᴇɴᴄʀʏᴘᴛᴇᴅSᴛʀᴇᴀᴍ.');
            
            const _enc = await encryptedStream(_media, 'chat-wallpaper-image', { logger: sock.logger || console });
            let _directPath = null;
            try {
                const _up = await sock.waUploadToServer(_enc.encFilePath, { mediaType: 'chat-wallpaper-image', fileEncSha256B64: _enc.fileEncSha256.toString('base64') });
                _directPath = _up && _up.directPath;
            } finally {
                fs.promises.unlink(_enc.encFilePath).catch(() => {});
            }
            
            if (!_directPath) return reply('❌ ᴡᴀʟʟᴘᴀᴘᴇʀ ᴜᴘʟᴏᴀᴅ ғᴀɪʟᴇᴅ.');
            const _s = await __stThemeSend(sock, from, { customImage: { directPath: _directPath, mediaKey: _enc.mediaKey, fileEncSha256: _enc.fileEncSha256, fileSha256: _enc.fileSha256, dimLevel: 0 } }, reply, cmd);
            if (_s !== 'sent') return;
            return reply('✅ ᴡᴀʟʟᴘᴀᴘᴇʀ sᴇᴛ ғᴏʀ ᴇᴠᴇʀʏᴏɴᴇ ɪɴ ᴛʜɪs ᴄʜᴀᴛ.');
        } catch (e) {
            return reply('❌ ᴡᴀʟʟᴘᴀᴘᴇʀ ғᴀɪʟᴇᴅ: ' + (e && e.message ? e.message : String(e)));
        }
    }

    // ── THEMECHECK ──
    if (['themecheck', 'themestatus', 'checktheme'].includes(cmdName)) {
        try {
            globalThis.__stThemeServerPatch = __stThemePatchServerFile();
            const _main = require.resolve('@whiskeysockets/baileys');
            const _send = path.join(path.dirname(_main), 'Socket', 'messages-send.js');
            
            let _pkgVer = '?';
            try { _pkgVer = JSON.parse(fs.readFileSync(path.join(path.dirname(_main), 'package.json'), 'utf8')).version || '?'; } catch {}
            
            const _src = fs.readFileSync(_send, 'utf8');
            const _hasBranch = _src.includes("return 'chat_theme';");
            const _count = (_src.match(/chat_theme/g) || []).length;
            
            let _admin = '?';
            try {
                const _md = await sock.groupMetadata(from);
                const _me = String((sock.user && sock.user.id) || '').split(':')[0];
                const _p = (_md.participants || []).find(x => String(x.id || '').split(':')[0] === _me);
                _admin = _p ? String(!!_p.admin) : 'bot not in group?';
            } catch (e) { _admin = 'n/a (not a group?)'; }
            
            let _msg = 
                `🔍 *ᴛʜᴇᴍᴇ ᴄʜᴇᴄᴋ*\n\n` +
                `ᴘᴀᴛᴄʜ sᴛᴀᴛᴇ: ${String(globalThis.__stThemeServerPatch)}\n` +
                `ʙᴀɪʟᴇʏs: ${_pkgVer}\n` +
                `ʙʀᴀɴᴄʜ ɪɴ ғɪʟᴇ: ${_hasBranch}\n` +
                `ᴄʜᴀᴛ_ᴛʜᴇᴍᴇ ᴍᴇɴᴛɪᴏɴs: ${_count}\n` +
                `ʙᴏᴛ ɪs ɢʀᴏᴜᴘ ᴀᴅᴍɪɴ: ${_admin}\n`;
            
            if (globalThis.__stThemeServerPatch === 'patched') {
                _msg += '\n⚠️ ᴘᴀᴛᴄʜ ᴡᴀs ᴊᴜsᴛ ᴀᴘᴘʟɪᴇᴅ — ʀᴜɴ .ᴛʜᴇᴍᴇ ʀᴇᴅ ɴᴏᴡ.';
            }
            return reply(_msg);
        } catch (e) {
            return reply('❌ ᴛʜᴇᴍᴇ ᴄʜᴇᴄᴋ ғᴀɪʟᴇᴅ: ' + (e && e.message ? e.message : String(e)));
        }
    }
}

module.exports = themeCommand;
module.exports.meta = {
    aliases: ['chattheme', 'wallcolor', 'bubblecolor', 'chatbubble', 'bubblecolour', 'wall', 'setwallpaper', 'chatwallpaper', 'themecheck', 'themestatus', 'checktheme'],
    access: 'owner',
    category: 'SETTINGS'
};
