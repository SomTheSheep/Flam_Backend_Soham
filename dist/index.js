#!/usr/bin/env node
import { Command } from 'commander';
import { initializeDb } from './db/database.js';
import { setupCommands } from './cli/commands.js';
import { loadConfig } from './config/config.js';
async function main() {
    await initializeDb();
    loadConfig();
    const program = new Command();
    program
        .name('queuectl')
        .description('A CLI-based background job queue system')
        .version('1.0.0');
    setupCommands(program);
    program.parse(process.argv);
}
main().catch(err => {
    console.error('An unexpected error occurred:', err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map