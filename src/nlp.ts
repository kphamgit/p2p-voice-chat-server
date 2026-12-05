import winkNLP from 'wink-nlp';
import model from 'wink-eng-lite-web-model';

// wink-nlp with its English model, loaded once at startup (too slow to load per
// request) and shared: lemmatizing (controllers/lemmatize.ts) and the parts of
// speech of a Shadowing sentence's words (controllers/speech.ts).
export const nlp = winkNLP(model);
export const its = nlp.its;

// The part of speech (Universal POS tag: VERB, NOUN, AUX, ...) of each word of
// `sentence` in context, one per run of letters and apostrophes
// ([A-Za-z']+), in order; null where wink's tokens don't line up with a word.
// wink splits contractions ("Don't" -> "Do", "n't"): such a word gets its first
// part's tag.
export function wordTags(sentence: string): (string | null)[] {
    const words = sentence.match(/[A-Za-z']+/g) ?? [];
    const letters = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/[^a-z']/g, '');
    let tokens: { text: string; pos: string }[] = [];
    try {
        const doc = nlp.readDoc(sentence);
        const texts = doc.tokens().out() as string[];
        const tags = doc.tokens().out(its.pos as any) as string[];
        tokens = texts.map((t, i) => ({ text: letters(t), pos: tags[i] ?? '' })).filter((t) => t.text);
    } catch (err) {
        console.error('❌ Tagging the parts of speech failed:', err);
        return words.map(() => null);
    }
    let k = 0;
    return words.map((word) => {
        const target = letters(word);
        // The tokens that spell this word, from token k on.
        let built = '';
        const first = tokens[k];
        let j = k;
        while (j < tokens.length && built.length < target.length && target.startsWith(built + tokens[j]!.text)) {
            built += tokens[j]!.text;
            j++;
        }
        if (built === target && first) {
            k = j;
            return first.pos || null;
        }
        // Out of step: find the word further on, else leave it untagged.
        const ahead = tokens.findIndex((t, i) => i >= k && t.text === target);
        if (ahead >= 0) {
            k = ahead + 1;
            return tokens[ahead]!.pos || null;
        }
        return null;
    });
}
