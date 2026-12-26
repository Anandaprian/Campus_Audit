import { seedDatabase } from '../lib/seedData';

const force = process.argv.includes('--reset');
const result = seedDatabase(force);
console.log(`[seed] ${result.message}`);
