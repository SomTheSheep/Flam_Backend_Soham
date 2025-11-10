import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const configPath = path.resolve(__dirname, '../../config.json');
let config = {
    'max-retries': 3,
    'backoff-base': 2,
};
export function loadConfig() {
    if (fs.existsSync(configPath)) {
        const rawData = fs.readFileSync(configPath, 'utf-8');
        config = { ...config, ...JSON.parse(rawData) };
    }
}
export function saveConfig() {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}
export function setConfig(key, value) {
    config[key] = !isNaN(Number(value)) ? Number(value) : value;
    saveConfig();
}
export function getConfig(key) {
    return config[key];
}
//# sourceMappingURL=config.js.map