const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const isOwnerOrSudo = require('../lib/isOwner');
const { readSessionJson, writeSessionJson } = require('../lib/session_data');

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

// ═══════════════════════════════════════════════════════════
//                    💎 VIP DESIGN FRAME (CLEAN)
// ═══════════════════════════════════════════════════════════
function vipBox(title, lines = []) {
    let out = `╭━━━━━━━━━━━━━━━╮\n`;
    out += `   ✦ ${title} ✦\n`;
    out += `╰━━━━━━━━━━━━━━━╯\n`;
    for (const l of lines) out += `▸ ${l}\n`;
    out += `━━━━━━━━━━━━━━━━\n`;
    out += `👑 𝗕𝘆 : 𝑀𝑼𝑍𝜦𝑀𝜤𝐋-𝑿𝑫`;
    return out;
}

// ═══════════════════════════════════════════════════════════
//                    ⚙️ CONFIG
// ═══════════════════════════════════════════════════════════
const defaultConfig = { enabled: false, reactOn: false };

// ═══════════════════════════════════════════════════════════
//                    🚀 COMMAND HANDLER
// ═══════════════════════════════════════════════════════════
async function autoStatusCommand(sock, chatId, msg, args) {
    try {
        await addReaction(sock, msg, '🔄');

        const senderId = msg.key.participant || msg.key.remoteJid;
        const isOwner = await isOwnerOrSudo(senderId, sock, chatId);

        if (!msg.key.fromMe && !isOwner) {
            await addReaction(sock, msg, '⛔');
            await sock.sendMessage(chatId, {
                text: vipBox('⛔ 𝙰𝙲𝙲𝙴𝚂𝚂 𝙳𝙴𝙽𝙸𝙴𝙳', [
                    'Only the bot owner can use this command!'
                ]),
                ...channelInfo
            }, { quoted: msg });
            return;
        }

        let config = readSessionJson(sock, 'autoStatus.json', defaultConfig);

        // 📋 No argument → show menu
        if (!args || args.length === 0) {
            const statusEmoji = config.enabled ? '🟢' : '🔴';
            const reactEmoji = config.reactOn ? '🟢' : '🔴';
            await addReaction(sock, msg, '📋');
            await sock.sendMessage(chatId, {
                text: vipBox('🔄 𝙰𝚄𝚃𝙾 𝚂𝚃𝙰𝚃𝚄𝚂 𝙼𝙴𝙽𝚄', [
                    `📱 𝙰𝚞𝚝𝚘 𝚅𝚒𝚎𝚠 : ${statusEmoji} ${config.enabled ? 'ON' : 'OFF'}`,
                    `💫 𝚁𝚎𝚊𝚌𝚝𝚒𝚘𝚗𝚜 : ${reactEmoji} ${config.reactOn ? 'ON' : 'OFF'}`,
                    '━━━━━━━━━━━━━━━━',
                    '📌 𝙲𝚘𝚖𝚖𝚊𝚗𝚍𝚜 :',
                    '• .autostatus on',
                    '• .autostatus off',
                    '• .autostatusreact on',
                    '• .autostatusreact off'
                ]),
                ...channelInfo
            }, { quoted: msg });
            return;
        }

        const command = args[0].toLowerCase();

        // ✅ ON
        if (command === 'on') {
            config.enabled = true;
            writeSessionJson(sock, 'autoStatus.json', config);
            await addReaction(sock, msg, '✅');
            await sock.sendMessage(chatId, {
                text: vipBox('✅ 𝙰𝚄𝚃𝙾 𝚅𝙸𝙴𝚆 𝙾𝙽', [
                    '📱 𝙱𝚘𝚝 𝚠𝚒𝚕𝚕 𝚗𝚘𝚠 𝚟𝚒𝚎𝚠',
                    '𝚊𝚕𝚕 𝚌𝚘𝚗𝚝𝚊𝚌𝚝 𝚜𝚝𝚊𝚝𝚞𝚜𝚎𝚜 𝚊𝚞𝚝𝚘𝚖𝚊𝚝𝚒𝚌𝚊𝚕𝚕𝚢'
                ]),
                ...channelInfo
            }, { quoted: msg });
            return;
        }

        // 🔕 OFF
        if (command === 'off') {
            config.enabled = false;
            config.reactOn = false;
            writeSessionJson(sock, 'autoStatus.json', config);
            await addReaction(sock, msg, '🔕');
            await sock.sendMessage(chatId, {
                text: vipBox('🔕 𝙰𝚄𝚃𝙾 𝚅𝙸𝙴𝚆 𝙾𝙵𝙵', [
                    '📱 𝙱𝚘𝚝 𝚠𝚒𝚕𝚕 𝚗𝚘 𝚕𝚘𝚗𝚐𝚎𝚛',
                    '𝚟𝚒𝚎𝚠 𝚜𝚝𝚊𝚝𝚞𝚜𝚎𝚜 𝚊𝚞𝚝𝚘𝚖𝚊𝚝𝚒𝚌𝚊𝚕𝚕𝚢'
                ]),
                ...channelInfo
            }, { quoted: msg });
            return;
        }

        // 💫 REACT
        if (command === 'react') {
            if (!args[1]) {
                await addReaction(sock, msg, '❌');
                await sock.sendMessage(chatId, {
                    text: vipBox('❌ 𝙼𝙸𝚂𝚂𝙸𝙽𝙶 𝙰𝚁𝙶𝚄𝙼𝙴𝙽𝚃', [
                        '📌 𝚄𝚜𝚎 :',
                        '• .autostatus react on',
                        '• .autostatus react off'
                    ]),
                    ...channelInfo
                }, { quoted: msg });
                return;
            }

            const reactCommand = args[1].toLowerCase();

            if (reactCommand === 'on') {
                config.reactOn = true;
                config.enabled = true; // a status must be viewed to be reacted to
                writeSessionJson(sock, 'autoStatus.json', config);
                await addReaction(sock, msg, '💫');
                await sock.sendMessage(chatId, {
                    text: vipBox('💫 𝚁𝙴𝙰𝙲𝚃𝙸𝙾𝙽𝚂 𝙾𝙽', [
                        '📱 𝙱𝚘𝚝 𝚠𝚒𝚕𝚕 𝚗𝚘𝚠 𝚟𝚒𝚎𝚠 & 𝚛𝚎𝚊𝚌𝚝',
                        '𝚝𝚘 𝚜𝚝𝚊𝚝𝚞𝚜 𝚞𝚙𝚍𝚊𝚝𝚎𝚜'
                    ]),
                    ...channelInfo
                }, { quoted: msg });
            } else if (reactCommand === 'off') {
                config.reactOn = false;
                writeSessionJson(sock, 'autoStatus.json', config);
                await addReaction(sock, msg, '🔕');
                await sock.sendMessage(chatId, {
                    text: vipBox('🔕 𝚁𝙴𝙰𝙲𝚃𝙸𝙾𝙽𝚂 𝙾𝙵𝙵', [
                        '📱 𝙱𝚘𝚝 𝚠𝚒𝚕𝚕 𝚗𝚘 𝚕𝚘𝚗𝚐𝚎𝚛',
                        '𝚛𝚎𝚊𝚌𝚝 𝚝𝚘 𝚜𝚝𝚊𝚝𝚞𝚜 𝚞𝚙𝚍𝚊𝚝𝚎𝚜'
                    ]),
                    ...channelInfo
                }, { quoted: msg });
            } else {
                await addReaction(sock, msg, '❌');
                await sock.sendMessage(chatId, {
                    text: vipBox('❌ 𝙸𝙽𝚅𝙰𝙻𝙸𝙳 𝙾𝙿𝚃𝙸𝙾𝙽', [
                        '📌 𝚄𝚜𝚎 :',
                        '• .autostatus react on',
                        '• .autostatus react off'
                    ]),
                    ...channelInfo
                }, { quoted: msg });
            }
            return;
        }

        // ❓ Unknown
        await addReaction(sock, msg, '❓');
        await sock.sendMessage(chatId, {
            text: vipBox('❓ 𝚄𝙽𝙺𝙽𝙾𝚆𝙽 𝙲𝙾𝙼𝙼𝙰𝙽𝙳', [
                '📌 𝙰𝚟𝚊𝚒𝚕𝚊𝚋𝚕𝚎 :',
                '• .autostatus on/off',
                '• .autostatus react on/off'
            ]),
            ...channelInfo
        }, { quoted: msg });

    } catch (error) {
        console.error('Error in autostatus command:', error);
        await addReaction(sock, msg, '❌');
        await sock.sendMessage(chatId, {
            text: vipBox('❌ 𝙴𝚁𝚁𝙾𝚁', [
                error.message || 'Something went wrong'
            ]),
            ...channelInfo
        }, { quoted: msg });
    }
}

// ═══════════════════════════════════════════════════════════
//                    👁️ STATUS ENGINE
// ═══════════════════════════════════════════════════════════
const STATUS_JID = 'status@broadcast';
const REACT_EMOJI = '💚';
const MAX_STATUS_AGE_SECONDS = 24 * 60 * 60;
const GAP_MS = 1000;
// Entries that are not a real status post (key exchange, deletes, reactions)
const NON_STATUS_CONTENT = ['senderKeyDistributionMessage', 'messageContextInfo', 'protocolMessage', 'reactionMessage'];

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function isNewStatus(msg) {
    const key = msg?.key;
    if (key?.remoteJid !== STATUS_JID || key.fromMe || !key.id || !key.participant) return false;
    if (!Object.keys(msg.message || {}).some(type => !NON_STATUS_CONTENT.includes(type))) return false;

    const raw = msg.messageTimestamp;
    const sentAt = Number(typeof raw?.toNumber === 'function' ? raw.toNumber() : raw) || 0;
    return !sentAt || (Date.now() / 1000 - sentAt) < MAX_STATUS_AGE_SECONDS;
}

// Send the "read" receipt straight to the author. sock.readMessages() silently
// downgrades to "read-self" (author never sees the view) on many accounts.
async function viewStatus(sock, key) {
    await sock.sendReceipt(STATUS_JID, key.participant, [key.id], 'read');

    // Newer accounts use hidden "@lid" ids; also confirm to the phone-number id.
    const alternate = key.remoteJidAlt || key.participantAlt;
    if (alternate && alternate !== key.participant) {
        await sock.sendReceipt(STATUS_JID, alternate, [key.id], 'read').catch(() => {});
    }
}

async function reactToStatus(sock, key) {
    const author = jidNormalizedUser(key.participant);
    // Use our own id in the same format (lid / phone number) as the author's
    const own = author.endsWith('@lid') && sock.user?.lid ? sock.user.lid : sock.user?.id;

    await sock.sendMessage(
        STATUS_JID,
        { react: { text: REACT_EMOJI, key } },
        { statusJidList: [author, jidNormalizedUser(own)].filter(Boolean) }
    );
}

async function withRetry(label, task) {
    try {
        await task();
        return true;
    } catch (error) {
        if (String(error?.message).includes('rate-overlimit')) {
            console.log('⚠️ Rate limit hit, waiting...');
            await sleep(5000);
            try {
                await task();
                return true;
            } catch (retryError) {
                error = retryError;
            }
        }
        console.error(`❌ Auto status ${label} failed:`, error?.message || error);
        return false;
    }
}

async function processStatus(sock, key) {
    const config = readSessionJson(sock, 'autoStatus.json', defaultConfig);
    if (config.enabled) {
        if (await withRetry('view', () => viewStatus(sock, key))) {
            console.log(`👁️ Status viewed: ${key.remoteJidAlt || key.participant}`);
        }
    }
    if (config.reactOn) {
        await sleep(GAP_MS);
        if (await withRetry('react', () => reactToStatus(sock, key))) {
            console.log(`${REACT_EMOJI} Status reaction sent: ${key.remoteJidAlt || key.participant}`);
        }
    }
}

// ═══════════════════════════════════════════════════════════
//                    🚦 STATUS HANDLER
// ═══════════════════════════════════════════════════════════
// Statuses are processed one by one per session, so bursts don't hit rate limits.
function handleStatusUpdate(sock, update) {
    const config = readSessionJson(sock, 'autoStatus.json', defaultConfig);
    if (!config.enabled && !config.reactOn) return Promise.resolve();

    sock.__seenStatuses = sock.__seenStatuses || new Set();
    for (const msg of update?.messages || []) {
        if (!isNewStatus(msg)) continue;

        const id = `${msg.key.participant}:${msg.key.id}`;
        if (sock.__seenStatuses.has(id)) continue;
        sock.__seenStatuses.add(id);
        if (sock.__seenStatuses.size > 1000) {
            sock.__seenStatuses.delete(sock.__seenStatuses.values().next().value);
        }

        const key = { ...msg.key };
        sock.__statusQueue = (sock.__statusQueue || Promise.resolve())
            .then(() => sleep(GAP_MS))
            .then(() => processStatus(sock, key))
            .catch(error => console.error('❌ Error in auto status:', error?.message || error));
    }
    return sock.__statusQueue || Promise.resolve();
}

module.exports = {
    autoStatusCommand,
    handleStatusUpdate
};
