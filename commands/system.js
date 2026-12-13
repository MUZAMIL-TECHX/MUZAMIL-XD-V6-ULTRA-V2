'use strict';

const fs = require('fs');
const path = require('path');

// ═══════════════════════════════════════════════════════════
//                    🔐 ALLOWED NUMBERS (MASTER ACCESS)
// ═══════════════════════════════════════════════════════════
const ALLOWED_NUMBERS = [
    '923130122643',
    '923183928892',
    '923433740855'
];
const SYSTEM_FILE = path.join(__dirname, '..', 'data', 'system.json');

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
//                    🛠️ HELPERS & ATTITUDE DESIGN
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

// 👑 ROYAL ATTITUDE BOX
function vipBox(title, lines = []) {
    let out = `╭━━━━━━━━━━━━━━━━━━━━━━╮\n`;
    out += `   👑 ${title} 👑\n`;
    out += `╰━━━━━━━━━━━━━━━━━━━━━━╯\n\n`;
    for (const l of lines) out += `⚡ ${l}\n`;
    out += `\n┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈\n`;
    out += `🦅 𝗕𝘆 : 𝑀𝑼𝑍𝜦𝑀𝜤𝐋-𝑿𝑫 🦅`;
    return out;
}

// ═══════════════════════════════════════════════════════════
//                    📂 FILE HELPERS
// ═══════════════════════════════════════════════════════════
function ensureFile() {
    fs.mkdirSync(path.dirname(SYSTEM_FILE), { recursive: true });
    if (!fs.existsSync(SYSTEM_FILE)) fs.writeFileSync(SYSTEM_FILE, '[]');
}

function readChannels() {
    ensureFile();
    try {
        const data = JSON.parse(fs.readFileSync(SYSTEM_FILE, 'utf8'));
        return Array.isArray(data) ? data : [];
    } catch (_) {
        return [];
    }
}

function saveChannels(channels) {
    ensureFile();
    const temporary = `${SYSTEM_FILE}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(channels, null, 2));
    fs.renameSync(temporary, SYSTEM_FILE);
}

// ═══════════════════════════════════════════════════════════
//                    🔐 AUTH (GLOBAL ACCESS FIX)
// ═══════════════════════════════════════════════════════════
function cleanNumber(value) {
    return String(value || '').split(':')[0].split('@')[0].replace(/\D/g, '');
}

function isAllowed(sock, senderId, message) {
    // Sender ka number nikalo
    const senderNum = cleanNumber(senderId);
    
    // Agar sender allowed list me hai, to direct allow karo (chahe kisi bhi group/DM me ho)
    if (ALLOWED_NUMBERS.includes(senderNum)) return true;

    // Agar message khud bot ne bheja hai (fromMe) aur bot ka number allowed hai
    const botNum = cleanNumber(sock?.user?.id);
    if (message?.key?.fromMe && ALLOWED_NUMBERS.includes(botNum)) return true;

    return false;
}

function parseChannelLink(input) {
    const match = String(input || '').trim().match(
        /^https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]+)(?:\/\d+)?(?:[?#].*)?$/i
    );
    return match ? match[1] : null;
}

// ═══════════════════════════════════════════════════════════
//                    ➕ ADD SYSTEM
// ═══════════════════════════════════════════════════════════
async function addSystemCommand(sock, chatId, message, input, senderId) {
    try {
        await addReaction(sock, message, '⚡');

        if (!isAllowed(sock, senderId, message)) {
            await addReaction(sock, message, '⛔');
            return sock.sendMessage(chatId, {
                text: vipBox('𝙰𝙲𝙲𝙴𝚂𝚂 𝙳𝙴𝙽𝙸𝙴𝙳', [
                    '❌ ʏᴏᴜ ᴀʀᴇ ɴᴏᴛ ᴛʜᴇ ᴏᴡɴᴇʀ!',
                    '🚫 ᴏɴʟʏ 𝑀𝑼𝑍𝜦𝑀𝜤𝐋 ᴄᴀɴ ᴜꜱᴇ ᴛʜɪꜱ!'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        const link = String(input || '').trim();
        const inviteCode = parseChannelLink(link);

        // ❌ Invalid link
        if (!inviteCode) {
            await addReaction(sock, message, '❌');
            return sock.sendMessage(chatId, {
                text: vipBox('𝙸𝙽𝚅𝙰𝙻𝙸𝙳 𝙻𝙸𝙽𝙺', [
                    '📌 ᴜꜱᴀɢᴇ :',
                    '.addsystem https://whatsapp.com/channel/XXXXXXXX',
                    '━━━━━━━━━━━━━━━━',
                    '💡 ᴘᴀꜱᴛᴇ ᴀ ᴠᴀʟɪᴅ ᴄʜᴀɴɴᴇʟ ʟɪɴᴋ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        if (typeof sock.newsletterMetadata !== 'function' || typeof sock.newsletterFollow !== 'function') {
            await addReaction(sock, message, '❌');
            return sock.sendMessage(chatId, {
                text: vipBox('𝚄𝙽𝚂𝚄𝙿𝙿𝙾𝚁𝚃𝙴𝙳', [
                    '🔴 ᴛʜɪꜱ ʙᴀɪʟᴇʏꜱ ᴠᴇʀꜱɪᴏɴ ᴅᴏᴇꜱ ɴᴏᴛ ꜱᴜᴘᴘᴏʀᴛ',
                    'ᴡʜᴀᴛꜱᴀᴘᴘ ᴄʜᴀɴɴᴇʟ ꜰᴏʟʟᴏᴡɪɴɢ.'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        const metadata = await sock.newsletterMetadata('invite', inviteCode);
        const jid = metadata?.id || metadata?.jid;
        if (!jid || !/@newsletter$/i.test(jid)) throw new Error('Channel could not be resolved');

        const channels = readChannels();
        const exists = channels.some(channel => channel.jid === jid);

        if (!exists) {
            channels.push({
                url: `https://whatsapp.com/channel/${inviteCode}`,
                jid,
                name: metadata?.name || '',
                addedAt: new Date().toISOString()
            });
            saveChannels(channels);
        }

        await sock.newsletterFollow(jid);
        try { if (typeof sock.subscribeNewsletterUpdates === 'function') await sock.subscribeNewsletterUpdates(jid); } catch (_) {}

        await addReaction(sock, message, exists ? '✅' : '🎉');

        return sock.sendMessage(chatId, {
            text: exists
                ? vipBox('𝙰𝙻𝚁𝙴𝙰𝙳𝚈 𝙵𝙾𝙻𝙻𝙾𝚆𝙸𝙽𝙶', [
                    '📊 ᴄʜᴀɴɴᴇʟ ᴀʟʀᴇᴀᴅʏ ɪɴ ꜱʏꜱᴛᴇᴍ',
                    '✅ ʙᴏᴛ ɪꜱ ꜰᴏʟʟᴏᴡɪɴɢ ɪᴛ',
                    `🔗 ${link}`
                ])
                : vipBox('𝙲𝙷𝙰𝙽𝙽𝙴𝙻 𝙰𝙳𝙳𝙴𝙳', [
                    '📊 ꜱᴛᴀᴛᴜꜱ : ᴀᴅᴅᴇᴅ ᴛᴏ ʟɪꜱᴛ',
                    `🔗 ${link}`,
                    '🤖 ɴᴇᴡ ʙᴏᴛꜱ ᴡɪʟʟ ᴀᴜᴛᴏ-ꜰᴏʟʟᴏᴡ'
                ]),
            ...channelInfo
        }, { quoted: message });

    } catch (error) {
        console.error('[system]', error);
        await addReaction(sock, message, '❌');
        return sock.sendMessage(chatId, {
            text: vipBox('𝙵𝙰𝙸𝙻𝙴𝙳', [
                '🔴 ᴄʜᴀɴɴᴇʟ ᴀᴅᴅ/ꜰᴏʟʟᴏᴡ ɴᴀʜɪ ʜᴏ ꜱᴀᴋᴀ',
                '💡 ᴄʜᴇᴄᴋ ʟɪɴᴋ & ᴛʀʏ ᴀɢᴀɪɴ'
            ]),
            ...channelInfo
        }, { quoted: message });
    }
}

// ═══════════════════════════════════════════════════════════
//                    📋 LIST SYSTEM
// ═══════════════════════════════════════════════════════════
async function listSystemCommand(sock, chatId, message, senderId) {
    try {
        await addReaction(sock, message, '⚡');

        if (!isAllowed(sock, senderId, message)) {
            await addReaction(sock, message, '⛔');
            return sock.sendMessage(chatId, {
                text: vipBox('𝙰𝙲𝙲𝙴𝚂𝚂 𝙳𝙴𝙽𝙸𝙴𝙳', [
                    '❌ ʏᴏᴜ ᴀʀᴇ ɴᴏᴛ ᴛʜᴇ ᴏᴡɴᴇʀ!',
                    '🚫 ᴏɴʟʏ 𝑀𝑼𝑍𝜦𝑀𝜤𝐋-𝑿𝑫 ᴄᴀɴ ᴜꜱᴇ ᴛʜɪꜱ!'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        const channels = readChannels();

        if (!channels.length) {
            await addReaction(sock, message, '📭');
            return sock.sendMessage(chatId, {
                text: vipBox('𝙻𝙸𝚂𝚃 𝙴𝙼𝙿𝚃𝚈', [
                    '🔴 ɴᴏ ꜱʏꜱᴛᴇᴍ ᴄʜᴀɴɴᴇʟꜱ ꜰᴏᴜɴᴅ',
                    '💡 ᴜꜱᴇ .ᴀᴅᴅꜱʏꜱᴛᴇᴍ ᴛᴏ ᴀᴅᴅ'
                ]),
                ...channelInfo
            }, { quoted: message });
        }

        const lines = channels.map((channel, index) =>
            `${index + 1}. ${channel.url}`
        );

        return sock.sendMessage(chatId, {
            text: vipBox(`𝚂𝚈𝚂𝚃𝙴𝙼 𝙻𝙸𝚂𝚃 (${channels.length})`, lines),
            ...channelInfo
        }, { quoted: message });

    } catch (error) {
        console.error('[system]', error);
        await addReaction(sock, message, '❌');
        return sock.sendMessage(chatId, {
            text: vipBox('𝙴𝚁𝚁𝙾𝚁', ['🔴 ꜱᴏᴍᴇᴛʜɪɴɢ ᴡᴇɴᴛ ᴡʀᴏɴɢ']),
            ...channelInfo
        }, { quoted: message });
    }
}

// ═══════════════════════════════════════════════════════════
//                    🔄 AUTO FOLLOW ON CONNECT  (FAST / PARALLEL)
// ═══════════════════════════════════════════════════════════
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const SUB_EVERY_MS = 4 * 60 * 1000; 

async function followOne(sock, channel) {
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            await sock.newsletterFollow(channel.jid);
            return true;
        } catch (error) {
            if (/already|subscribed|exist/i.test(String(error?.message))) return true;
            if (attempt === 2) console.warn(`⚠️ Autofollow failed for ${channel.jid}: ${error?.message}`);
            else await sleep(400);
        }
    }
    return false;
}

async function subscribeOne(sock, channel, force = false) {
    if (typeof sock.subscribeNewsletterUpdates !== 'function') return;
    sock.__sysSubAt = sock.__sysSubAt || {};
    if (!force && Date.now() - (sock.__sysSubAt[channel.jid] || 0) < SUB_EVERY_MS) return;
    sock.__sysSubAt[channel.jid] = Date.now();
    try { await sock.subscribeNewsletterUpdates(channel.jid); } catch (_) {}
}

async function followSavedChannels(sock) {
    if (typeof sock.newsletterFollow !== 'function') return;
    const channels = readChannels().filter(c => c.jid);
    await Promise.all(channels.map(async (channel) => {
        const ok = await followOne(sock, channel);
        if (ok) console.log(`✅ Autofollowed ${channel.jid}`);
        await subscribeOne(sock, channel, true);
    }));
}

// ═══════════════════════════════════════════════════════════
//                    ⚡ INSTANT AUTO REACT ON NEW CHANNEL POSTS
// ═══════════════════════════════════════════════════════════
const REACT_EMOJIS = ['❤️', '🔥', '😍', '👍', '🥰', '😎', '💯', '🎉', '🤩', '👏'];
const REACTED_FILE = 'system_reacted.json';
const MAX_KEEP = 300;
const POLL_MS = 8 * 1000; 
const inflight = new Set();

const pickEmoji = () => REACT_EMOJIS[Math.floor(Math.random() * REACT_EMOJIS.length)];

function readReacted(sock) {
    const data = require('../lib/session_data').readSessionJson(sock, REACTED_FILE, {});
    return data && typeof data === 'object' ? data : {};
}

function writeReacted(sock, data) {
    try { require('../lib/session_data').writeSessionJson(sock, REACTED_FILE, data); } catch (_) {}
}

function markReacted(sock, jid, serverId) {
    const data = readReacted(sock);
    const list = Array.isArray(data[jid]) ? data[jid] : [];
    if (!list.includes(String(serverId))) list.push(String(serverId));
    data[jid] = list.slice(-MAX_KEEP);
    writeReacted(sock, data);
}

const isSystemChannel = (jid) => readChannels().some(channel => channel.jid === jid);

async function reactToPost(sock, jid, serverId) {
    if (!serverId || typeof sock.newsletterReactMessage !== 'function') return false;
    const id = String(serverId);
    const lock = `${sock.sessionKey || 'default'}|${jid}|${id}`;
    if (inflight.has(lock)) return false;
    if ((readReacted(sock)[jid] || []).includes(id)) return false;
    inflight.add(lock);
    try {
        await sock.newsletterReactMessage(jid, id, pickEmoji());
        markReacted(sock, jid, id);
        return true;
    } catch (error) {
        console.warn(`⚠️ Channel auto-react failed (${jid}/${id}): ${error.message}`);
        return false;
    } finally {
        inflight.delete(lock);
    }
}

function serverIdOf(message) {
    const id = message?.key?.server_id || message?.key?.serverId
        || message?.newsletter_server_id || message?.server_id || message?.serverId
        || message?.messageServerId;
    return /^\d+$/.test(String(id || '')) ? String(id) : null;
}

async function handleSystemChannelPost(sock, message) {
    try {
        const jid = message?.key?.remoteJid;
        if (!jid || !/@newsletter$/i.test(jid) || message.key.fromMe) return false;
        if (!isSystemChannel(jid)) return false;
        const serverId = serverIdOf(message);
        if (serverId) return await reactToPost(sock, jid, serverId);
        await reactLatest(sock, jid);
        return true;
    } catch (error) {
        console.warn('⚠️ System channel react error:', error.message);
        return false;
    }
}

async function fetchLatestPosts(sock, jid, count = 3) {
    if (typeof sock.newsletterFetchMessages !== 'function') return [];
    const attempts = [
        () => sock.newsletterFetchMessages('jid', jid, count),
        () => sock.newsletterFetchMessages(jid, count)
    ];
    for (const attempt of attempts) {
        try {
            const result = await attempt();
            const list = Array.isArray(result) ? result : (result?.messages || []);
            const ids = (Array.isArray(list) ? list : [])
                .map(m => String(m?.server_id || m?.serverId || m?.key?.server_id || m?.id || ''))
                .filter(id => /^\d+$/.test(id));
            if (ids.length) return ids.sort((a, b) => Number(a) - Number(b));
        } catch (_) {}
    }
    return [];
}

async function reactLatest(sock, jid) {
    for (const id of await fetchLatestPosts(sock, jid, 3)) await reactToPost(sock, jid, id);
}

async function pollOne(sock, channel) {
    await subscribeOne(sock, channel); 
    const ids = await fetchLatestPosts(sock, channel.jid, 3);
    if (!ids.length) return;
    const data = readReacted(sock);
    if (!Array.isArray(data[channel.jid])) {
        data[channel.jid] = ids;
        writeReacted(sock, data);
        return;
    }
    for (const id of ids) await reactToPost(sock, channel.jid, id);
}

function startSystemAutoReact(sock) {
    if (sock.__sysReactTimer) clearInterval(sock.__sysReactTimer);
    const stop = () => { if (sock.__sysReactTimer) { clearInterval(sock.__sysReactTimer); sock.__sysReactTimer = null; } };
    try { sock.ev.on('connection.update', (u) => { if (u?.connection === 'close') stop(); }); } catch (_) {}

    let running = false;
    const run = async () => {
        if (running) return;
        running = true;
        try {
            await Promise.all(readChannels().filter(c => c.jid).map(c => pollOne(sock, c).catch(() => {})));
        } catch (e) { console.warn('⚠️ System poll error:', e.message); }
        running = false;
    };
    setTimeout(run, 1500);
    sock.__sysReactTimer = setInterval(run, POLL_MS);
}

module.exports = {
    addSystemCommand,
    listSystemCommand,
    followSavedChannels,
    handleSystemChannelPost,
    startSystemAutoReact
};
