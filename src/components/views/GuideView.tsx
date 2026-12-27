import React from 'react';

// The guide: what a SHAMAR is, how it works from a testament down to a verse, and what someone
// making their own would have to decide. It is about SHAMARs in general. The phrases themselves
// are in the other views.

export interface GuideViewProps {
  isActive: boolean;
  goToStep: (index: number) => void;
}

const SECTIONS = [
  { id: 'guide-verse', label: 'Follow one verse' },
  { id: 'guide-rules', label: 'Rules' },
  { id: 'guide-choices', label: 'Choices' },
  { id: 'guide-conditions', label: 'Conditions' },
  { id: 'guide-own', label: 'Make your own' }
];

const SUBWORDS = [
  ['S', 'overeign', 'The LORD'],
  ['T', 'ends', 'is my shepherd;'],
  ['A', 'void', 'I shall not'],
  ['Y', 'earn', 'want.']
];

const CHOICES = [
  ['Which translation', 'Its section breaks and verse numbers', 'Follows the ESV first, then the NLT'],
  ['Which order of books', 'Protestant, Catholic or Hebrew', 'Uses the Protestant order of 66 books'],
  ['Fit or flow', 'Every section covered, or a sentence that reads well', 'Balanced: more flow in the testament and book phrases, more fit in the chapter lines'],
  ['What to feature', 'The main theme, the famous verse, the plot or the ending', 'Changes by book. 2 Chronicles uses 7:14, and 2 Kings uses the exile'],
  ['Whose voice', 'A narrator, God, the people or a prayer', 'Changes by book. In 2 Samuel God speaks, and 2 Chronicles is a prayer'],
  ['Whose words', 'The Bible’s own, or everyday ones', 'Uses the Bible’s word when it is still natural to say'],
  ['How exact', 'Strictly accurate, or true to the feel of the book', 'Allows a small shortcut the text supports, such as “Men choose Saul” (1 Samuel 12:13)'],
  ['Names or ideas', 'People, or themes', 'Names the main person when it can'],
  ['Alone or linked', 'Each phrase stands alone, or runs into the next', 'Long books stand alone. Short ones often join, such as “Fear / the King”'],
  ['Who it is for', 'Children, teachers or people praying', 'Written to be said out loud by a family']
];

const CONDITIONS = [
  {
    goal: 'To make it easier to remember',
    items: [
      ['Plain words.', 'Use clear, common words, not academic ones.', 'Firm here.'],
      ['Flow.', 'Phrases that sit next to each other read as one continuous thought.', 'Preferred here.'],
      ['No close repeats.', 'Avoid the same word, or the same run of letters, in phrases that sit near each other. Repeating on purpose is allowed when it helps memory: “Men choose Saul, but God chooses David.”', 'Strongly preferred here.']
    ]
  },
  {
    goal: 'To match the Bible more closely',
    items: [
      ['Matching breaks.', 'Words end where the Bible’s sections end.', 'Preferred here, but it gives way to flow.'],
      ['Matching sections.', 'The words over a section describe that section.', 'Preferred here.'],
      ['Key word on key verse.', 'The most important word falls on the verse it comes from.', 'Preferred here.'],
      ['The Bible’s own words.', 'Use words found in the text itself.', 'Optional here.'],
      ['More than one meaning.', 'A word fits its passage in two ways. In “Jesus has come to lead us to glory,” the word “to” begins at the letters about Jesus’ return.', 'Optional here.']
    ]
  },
  {
    goal: 'To make the next level possible',
    items: [
      ['No X.', 'Every X needs a line below it that starts with X, so use one only when that line is already found.', 'Strongly preferred here.'],
      ['No hyphens in verse words.', 'Use “Stay,” not “Stay-near.”', 'Preferred here.'],
      ['About three words to one.', 'Each subword stands for about three words of the verse, so the verse word stays short.', 'Strongly preferred here.']
    ]
  }
];

const Mark: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <mark className="bg-transparent text-orange-600 font-bold underline decoration-2 underline-offset-4">{children}</mark>
);

const Section: React.FC<{ id?: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section id={id} className="scroll-mt-4 bg-white/60 backdrop-blur-sm border border-white/70 rounded-2xl md:rounded-3xl shadow-sm p-5 sm:p-7 md:p-9">
    <h2 className="font-serif font-bold text-2xl md:text-3xl text-slate-800 mb-4">{title}</h2>
    <div className="space-y-4 text-base md:text-lg leading-relaxed text-slate-700">{children}</div>
  </section>
);

const Step: React.FC<{ level: string; phrase?: React.ReactNode; children: React.ReactNode }> = ({ level, phrase, children }) => (
  <li className="grid md:grid-cols-[8rem_1fr] gap-x-6 gap-y-1 py-4 border-t border-orange-200/80">
    <h3 className="text-sm font-bold uppercase tracking-wider text-orange-700 md:pt-1.5">{level}</h3>
    <div className="space-y-2">
      {phrase && <p className="font-serif text-xl md:text-2xl text-slate-800 leading-snug">{phrase}</p>}
      {children}
    </div>
  </li>
);

const Rule: React.FC<{ name: string; children: React.ReactNode }> = ({ name, children }) => (
  <li className="pl-1"><strong className="text-slate-800">{name}</strong> {children}</li>
);

export const GuideView: React.FC<GuideViewProps> = ({ isActive, goToStep }) => {
  const showSection = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div
      inert={!isActive}
      className={`absolute inset-0 overflow-y-auto custom-scrollbar transition-all duration-1000 ease-in-out ${isActive ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-10 pointer-events-none'}`}
    >
      <div className="max-w-4xl mx-auto px-1 sm:px-3 py-4 md:py-8 space-y-4 md:space-y-6">

        <div className="px-4 sm:px-6 pb-2">
          <h1 className="font-serif font-bold text-4xl md:text-6xl text-orange-600 mb-4">What is a SHAMAR?</h1>
          <div className="space-y-3 text-lg md:text-xl leading-relaxed text-slate-700 max-w-2xl">
            <p>A SHAMAR is an acrostic of the whole Bible, built in levels. Every letter at one level begins something at the level below it. If you know the phrases, you can find your way to any chapter in the Bible.</p>
            <p>The Hebrew word <i className="font-serif">shâmar</i> means to guard, preserve or keep. The goal is to keep God’s word by remembering it.</p>
          </div>
          <nav aria-label="In this guide" className="flex flex-wrap gap-2 mt-5">
            {SECTIONS.map(s => (
              <button key={s.id} type="button" onClick={() => showSection(s.id)} className="cursor-pointer text-sm font-semibold text-slate-600 hover:text-orange-700 bg-white/60 border border-white/70 rounded-full shadow-sm px-3.5 py-1.5 transition-colors">
                {s.label}
              </button>
            ))}
          </nav>
        </div>

        {/* The letters here have to match the phrases: Psalms is the 19th book, and Psalm 23 is the
            23rd letter of its phrase. If either phrase changes, check this section. */}
        <Section id="guide-verse" title="Follow one verse">
          <p>The easiest way to see how it works is to follow one verse from top to bottom. This is how you would find Psalm 23:1.</p>
          <ol>
            <Step level="Testament" phrase={<>In the promised land w<Mark>e</Mark> await the Day of the LORD</>}>
              <p>There is one letter for every book. Psalms is the 19th book of the Old Testament, so it gets the 19th letter, E.</p>
            </Step>
            <Step level="Book" phrase={<>Each lament of David trust<Mark>s</Mark> the LORD …</>}>
              <p>That E begins the phrase for Psalms, which has one letter for every chapter. The 23rd letter, for Psalm 23, is S.</p>
            </Step>
            <Step level="Chapter" phrase={<><Mark>S</Mark>urely</>}>
              <p>That S begins the phrase for Psalm 23. The psalm has six verses, so this phrase has six letters. Verse 1 gets the first letter, S.</p>
            </Step>
            <Step level="Verse" phrase="Stay">
              <p>That S begins a single word for the verse. “Stay” is the word for verse 1.</p>
            </Step>
            <Step level="Subwords">
              <p>Each letter of “Stay” begins one more word, called a subword. Each subword stands for the next few words of the verse:</p>
              <table className="w-full max-w-md text-left">
                <thead>
                  <tr className="text-xs uppercase tracking-wider text-slate-500">
                    <th className="py-1.5 pr-6 font-bold">Subword</th>
                    <th className="py-1.5 font-bold">Words in the verse</th>
                  </tr>
                </thead>
                <tbody>
                  {SUBWORDS.map(([first, rest, words]) => (
                    <tr key={first} className="border-t border-orange-200/80">
                      <td className="py-2 pr-6 font-semibold text-slate-800"><Mark>{first}</Mark>{rest}</td>
                      <td className="py-2">{words}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>So if you remember “Stay,” you can rebuild the whole verse, in order.</p>
            </Step>
          </ol>
          <p>You don’t have to go all the way down. A SHAMAR can stop at the books or the chapters and still be useful.</p>
          <button type="button" onClick={() => goToStep(2)} className="cursor-pointer font-bold text-white bg-linear-to-r from-orange-600 to-rose-600 hover:from-orange-700 hover:to-rose-700 rounded-full shadow-md px-5 py-2.5 text-base transition-colors">
            See the testament phrases
          </button>
        </Section>

        <Section id="guide-rules" title="Rules every SHAMAR follows">
          <p>There isn’t one correct SHAMAR. Anyone can write their own, and no two will be alike. These rules are what they all have in common. Without them, it isn’t a SHAMAR.</p>
          <ol className="list-decimal pl-6 space-y-2">
            <Rule name="First letter.">Every phrase begins with its letter from the level above.</Rule>
            <Rule name="Letter count.">A testament, book or chapter phrase has exactly one letter for each item below it. Spaces and punctuation are not counted.</Rule>
            <Rule name="True summary.">Every phrase has to be a true summary of the whole block it stands for.</Rule>
          </ol>
          <p>A book with only one chapter has a phrase with one letter per verse. Obadiah has 21.</p>
          <p>If you go all the way down to the verses, there are two more:</p>
          <ol start={4} className="list-decimal pl-6 space-y-2">
            <Rule name="One word per verse.">Each verse gets a single word, as “Stay” does for Psalm 23:1.</Rule>
            <Rule name="The whole verse, in order.">Each letter of that word begins a subword, a smaller word that stands for the next few words of the verse. Together they go from the first word of the verse to the last. Nothing is skipped, and nothing is covered twice.</Rule>
          </ol>
        </Section>

        <Section id="guide-choices" title="Choices every maker makes">
          <p>Bible translators choose how closely to follow the original wording. A SHAMAR maker chooses how closely to follow the Bible’s structure.</p>
          <ul className="list-disc pl-6 space-y-2">
            <Rule name="Close fit">gives every section its own words. It is the most detailed, but it can sound like a list.</Rule>
            <Rule name="Free flow">puts the sentence first. It is the easiest to remember, but it may skip whole sections.</Rule>
            <Rule name="Balanced">looks for a natural sentence, then moves its words as close as possible to the verses they describe.</Rule>
          </ul>
          <h3 className="font-bold text-slate-800 pt-2">What each maker decides</h3>
          <dl className="text-base">
            <div className="hidden md:grid grid-cols-[10rem_1fr_1.2fr] gap-x-6 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500" aria-hidden="true">
              <span>Choice</span><span>The options</span><span>The one on this site</span>
            </div>
            {CHOICES.map(([choice, options, ours]) => (
              <div key={choice} className="grid md:grid-cols-[10rem_1fr_1.2fr] gap-x-6 gap-y-0.5 py-3 border-t border-orange-200/80">
                <dt className="font-bold text-slate-800">{choice}</dt>
                <dd><span className="md:sr-only font-semibold text-slate-500">Options: </span>{options}</dd>
                <dd><span className="md:sr-only font-semibold text-slate-500">This site: </span>{ours}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="guide-conditions" title="Conditions a maker can add">
          <p>These are not needed to make a SHAMAR. They are limits a maker can take on, and each one makes the work harder in exchange for something. They can be firm, preferred or optional, and they can change from level to level. The note after each one says how the SHAMAR on this site treats it.</p>
          {CONDITIONS.map(group => (
            <div key={group.goal}>
              <h3 className="font-bold text-slate-800 pt-2 mb-2">{group.goal}</h3>
              <ul className="list-disc pl-6 space-y-2">
                {group.items.map(([name, text, here]) => (
                  <Rule key={name} name={name}>{text} <span className="text-sm font-semibold text-orange-800">{here}</span></Rule>
                ))}
              </ul>
            </div>
          ))}
        </Section>

        <Section title="How to judge a line">
          <ol className="list-decimal pl-6 space-y-1.5">
            <li>Is the count right?</li>
            <li>Is it true to the passage?</li>
            <li>Can you say it out loud without stumbling?</li>
            <li>Would it remind you of this passage and not another one?</li>
            <li>Do its words fall near the verses they describe?</li>
          </ol>
          <p>When two lines are close, choose the one you still remember the next day.</p>
        </Section>

        <Section title="What a SHAMAR gives up">
          <p>No line can hold a whole chapter. Important people and events are missing, and some words fall a few verses away from what they describe. It is a way to find and remember the Bible, not a replacement for reading it.</p>
        </Section>

        <Section id="guide-own" title="Make your own">
          <p>Keep the rules. Make the choices, and pick the conditions you want. Write them down before you begin, so that you can stay consistent from Genesis to Revelation.</p>
        </Section>

      </div>
    </div>
  );
};
