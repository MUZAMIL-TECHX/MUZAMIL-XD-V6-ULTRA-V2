const fs = require('fs');
const path = require('path');

function patchBaileysServer() {
    try {
        const main = require.resolve('@whiskeysockets/baileys');
        const sendFile = path.join(path.dirname(main), 'Socket', 'messages-send.js');
        
        if (!fs.existsSync(sendFile)) return;

        let src = fs.readFileSync(sendFile, 'utf8');
        const branchNeedle = "return 'chat_theme';";
        
        // Agar pehle se patch laga hua hai to kuch mat karo
        if (src.includes(branchNeedle)) {
            console.log('✅ Baileys Wallpaper Patch: Already applied.');
            return;
        }

        const branch14 = "        if (message.protocolMessage && message.protocolMessage.type === 34) {\n            return 'chat_theme';\n        }\n";
        const anchor14 = "    const getMediaType = (message) => {\n        if (message.imageMessage) {";
        const branchVan = "    if (message.protocolMessage && message.protocolMessage.type === 34) {\n      return 'chat_theme';\n    }\n";
        const anchorVan = "  const getMediaType = message => {\n    if (message.imageMessage) {";

        if (src.includes(anchor14)) {
            src = src.replace(anchor14, "    const getMediaType = (message) => {\n" + branch14 + "        if (message.imageMessage) {");
        } else if (src.includes(anchorVan)) {
            src = src.replace(anchorVan, "  const getMediaType = message => {\n" + branchVan + "    if (message.imageMessage) {");
        } else {
            console.log('⚠️ Baileys Wallpaper Patch: Anchor not found (Version changed?)');
            return;
        }

        fs.writeFileSync(sendFile, src);
        console.log('✅ Baileys Wallpaper Patch: Successfully applied on startup!');
    } catch (e) {
        console.error('❌ Patch error:', e.message);
    }
}

// Run the patch
patchBaileysServer();
