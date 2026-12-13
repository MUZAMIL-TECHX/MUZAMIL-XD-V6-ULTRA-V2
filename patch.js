const fs = require('fs');
const path = require('path');

function patchBaileysServer() {
    try {
        const _main = require.resolve('@whiskeysockets/baileys');
        const _send = path.join(path.dirname(_main), 'Socket', 'messages-send.js');
        
        if (!fs.existsSync(_send)) return;

        let _src = fs.readFileSync(_send, 'utf8');
        const _branchNeedle = "return 'chat_theme';";
        
        if (_src.includes(_branchNeedle)) {
            console.log('✅ Baileys Chat Theme Patch: Already applied.');
            return;
        }
        
        const _branch14 = "        if (message.protocolMessage && message.protocolMessage.type === 34) {\n            return 'chat_theme';\n        }\n";
        const _anchor14 = "    const getMediaType = (message) => {\n        if (message.imageMessage) {";
        const _branchVan = "    if (message.protocolMessage && message.protocolMessage.type === 34) {\n      return 'chat_theme';\n    }\n";
        const _anchorVan = "  const getMediaType = message => {\n    if (message.imageMessage) {";
        
        if (_src.includes(_anchor14)) {
            _src = _src.replace(_anchor14, "    const getMediaType = (message) => {\n" + _branch14 + "        if (message.imageMessage) {");
        } else if (_src.includes(_anchorVan)) {
            _src = _src.replace(_anchorVan, "  const getMediaType = message => {\n" + _branchVan + "    if (message.imageMessage) {");
        } else {
            console.log('⚠️ Baileys Chat Theme Patch: getMediaType anchor not found.');
            return;
        }
        
        fs.writeFileSync(_send, _src);
        console.log('✅ Baileys Chat Theme Patch: Successfully applied on startup!');
    } catch (e) { 
        console.error('❌ Patch error:', e.message); 
    }
}

patchBaileysServer();
