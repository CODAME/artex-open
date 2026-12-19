import { describe, expect, it } from "vitest";
import { phraseRandom } from "./ghostFontEngine";

// #8235: the engine draws each phrase's scatter from the contract's
// `seededRandom`. These values were recorded from the engine's own mulberry32
// copy before the swap, so a given phrase keeps haunting the same way.
describe("phraseRandom", () => {
  it.each([
    ["dream loud", [0.935639186995104, 0.12014265195466578, 0.006771657150238752, 0.13108235388062894, 0.199608338996768]],
    ["whisper", [0.4263081201352179, 0.24821903533302248, 0.496004696469754, 0.5238130397628993, 0.07701962487772107]],
    ["", [0.6112444521859288, 0.4935242917854339, 0.7740248835179955, 0.4122861116193235, 0.8122657814528793]],
  ])("%j yields the recorded sequence", (phrase, expected) => {
    const rand = phraseRandom(phrase);
    expect(expected.map(() => rand())).toEqual(expected);
  });
});
