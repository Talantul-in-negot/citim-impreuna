// Întrebările nu sunt în Git: testele folosesc private/intrebari.json dacă există, altfel unele de probă.
const fs = require('fs');
const path = require('path');
const real = path.join(__dirname, '..', 'private', 'intrebari.json');
function sample() {
  const verses = ['1samuel', '2samuel'].flatMap(f => new Function(fs.readFileSync(path.join(__dirname, '..', 'js', `verses-${f}.js`), 'utf8') + `;return VERSES_${f.toUpperCase()}`)());
  return Array.from({ length: 1000 }, (_, i) => ({
    id: `proba-${i + 1}`, category: 'Istorie', question: `Întrebarea de probă ${i + 1}?`, answer: 'Da',
    wrong: ['Nu', 'Poate'], ref: verses[Math.round(i * (verses.length - 1) / 999)].ref, scene: [['heart', 0, 0, 1]],
  }));
}
module.exports = fs.existsSync(real) ? JSON.parse(fs.readFileSync(real, 'utf8')) : sample();
