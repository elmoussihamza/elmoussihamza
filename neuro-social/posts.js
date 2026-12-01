// Slide content for the first 4 carousel posts.
const A = require('./art.js');
const cta = (next) => ({
  html: `<span class="tag lil">Your daily dose</span>
  <h1>Your brain is <span class="hl">fascinating.</span><br>Let's decode it.</h1>
  <p style="margin-top:40px">One brain fact and one daily tip, every day, explained by my AI twin.</p>
  <p style="margin-top:28px"><strong>Next post:</strong> ${next}</p>
  <div class="art"><svg viewBox="0 0 936 420">${A.brainMark(468, 220, 0.8)}</svg></div>
  <p><strong>Follow @neuro.decoded</strong> · save this · send it to a friend</p>`,
});

module.exports = [
  {
    title: 'Your brain is an energy hog',
    slides: [
      { html: `<span class="tag">Brain fact #1</span><h1>2% of your body.<br><span class="hl">20% of your energy.</span></h1><div class="art">${A.energy()}</div>` },
      { html: `<h2>Why is it so hungry?</h2><p style="margin-top:36px">You have about <strong>86 billion neurons</strong>. Every time one fires, it has to pump charged particles back across its membrane to reset itself.</p><p style="margin-top:28px">That reset work, billions of times per second, eats most of the brain's fuel.</p><div class="art">${A.neuron()}</div>`, src: 'Azevedo et al., 2009 · Attwell & Laughlin, 2001' },
      { html: `<h2>It never switches off.</h2><p style="margin-top:36px">Even when you're doing "nothing", your brain uses almost the same energy.</p><p style="margin-top:28px">Daydreaming switches on the <strong>default mode network</strong>: the circuits you use to remember the past, imagine the future and think about other people.</p><div class="art"><svg viewBox="0 0 936 440">${A.brainMark(468, 230, 0.9)}</svg></div>`, src: 'Raichle et al., 2001' },
      { html: `<span class="tag sun">Daily brain tip</span><h2>Fuel it like the expensive organ it is.</h2><ul class="tips"><li><strong>Drink water.</strong> Even mild dehydration can dull attention.</li><li><strong>Don't skip meals</strong> when you need to focus.</li><li><strong>Walk 10 minutes.</strong> Movement boosts blood flow to the brain.</li></ul>` },
      cta('Your brain rewires itself every time you learn.'),
    ],
    caption: `Your brain weighs about 1.4 kg, roughly 2% of you, yet it burns about 20% of your energy at rest. 🧠⚡

Why? 86 billion neurons constantly firing and resetting themselves. And it never really switches off: daydreaming runs on its own network.

Daily tip: water, regular meals, a 10-minute walk. Your brain will thank you.

Follow @neuro.decoded for one brain fact a day.
Content presented by my AI twin. Sources on the slides.`,
    hashtags: '#neuroscience #brain #brainfacts #science #sciencefacts #learnontiktok #neurosciencefacts #psychology #brainhealth #didyouknow',
    tiktok: {
      hook: 'Your brain is the most expensive thing you own. Literally.',
      script: [
        ['0–3s', 'Hook, close-up on AI twin', '"Your brain is the most expensive thing you own. Literally."'],
        ['3–10s', 'On-screen: 2% vs 20% bars', '"It\'s only about 2% of your body weight, but it burns around 20% of your energy."'],
        ['10–22s', 'Neuron animation, pulses on the axon', '"You have about 86 billion neurons. Every time one fires, it has to reset itself, pumping charged particles back out. Billions of times a second."'],
        ['22–32s', 'Twin leans in, text: "even at rest"', '"And it never switches off. When you daydream, a whole network lights up: the default mode network."'],
        ['32–42s', 'Checklist pops in', '"So: drink water, don\'t skip meals when you need to focus, and go walk ten minutes. Follow for a brain fact every day."'],
      ],
    },
  },
  {
    title: 'Learning rewires your brain',
    slides: [
      { html: `<span class="tag">Brain fact #2</span><h1>Learning <span class="hl">physically changes</span> your brain.</h1><div class="art">${A.neuron()}</div>` },
      { html: `<h2>The London taxi drivers.</h2><p style="margin-top:36px">To get a licence, London cabbies memorise a maze of about <strong>25,000 streets</strong>. It takes years.</p><p style="margin-top:28px">Brain scans showed they have a <strong>larger rear hippocampus</strong>, the brain's map-maker, and it grew with their years on the job.</p><div class="art">${A.taxiMap()}</div>`, src: 'Maguire et al., PNAS 2000' },
      { html: `<h2>Fire together,<br><span class="hl">wire together.</span></h2><p style="margin-top:36px">When two neurons are active at the same time, the connection between them gets stronger.</p><p style="margin-top:28px">Each repetition is a little more road paving. That's why practice works, and why habits are hard to break.</p><div class="art">${A.neuron()}</div>`, src: 'Hebb, 1949' },
      { html: `<span class="tag lil">Quote of the day</span><div class="art" style="flex-direction:column;align-items:flex-start;justify-content:center"><div class="quote">"Every man can, if he so desires, become the <span class="hl">sculptor of his own brain.</span>"</div><div class="who">Santiago Ramón y Cajal, father of modern neuroscience, Nobel Prize 1906</div></div>` },
      { html: `<span class="tag sun">Daily brain tip</span><h2>Sculpt yours: 15 minutes a day.</h2><ul class="tips"><li><strong>Pick one small skill</strong>: a language, an instrument, a new route.</li><li><strong>Repeat it on spaced days.</strong> Spacing beats cramming.</li><li><strong>Sleep on it.</strong> Memories are stored overnight.</li></ul>` },
      cta('Your brain takes out the trash while you sleep.'),
    ],
    caption: `London taxi drivers memorise about 25,000 streets. Brain scans showed their hippocampus, the brain's map-maker, was physically larger. 🚕🧠

Your brain is not fixed. Every time you learn, neurons that fire together wire together.

"Every man can, if he so desires, become the sculptor of his own brain." Santiago Ramón y Cajal

What will you sculpt today? Tell me in the comments 👇
Content presented by my AI twin.`,
    hashtags: '#neuroplasticity #neuroscience #learning #brain #studytips #selfimprovement #growthmindset #sciencetok #brainfacts #motivation',
    tiktok: {
      hook: 'Taxi drivers in London have different brains. Here\'s why.',
      script: [
        ['0–3s', 'Hook, map flying in behind the twin', '"Taxi drivers in London have different brains. Here\'s why."'],
        ['3–14s', 'Street-map animation, route drawing', '"To get their licence, they memorise around 25,000 streets. Scientists scanned their brains and found a bigger hippocampus, the part that builds mental maps."'],
        ['14–24s', 'Two neurons, link thickening', '"Your brain changes with what you practise. Neurons that fire together wire together."'],
        ['24–34s', 'Quote card full screen', '"Ramón y Cajal said it best: every person can become the sculptor of their own brain."'],
        ['34–42s', 'Twin to camera', '"Fifteen minutes a day, spaced out, then sleep on it. Follow for tomorrow\'s brain fact."'],
      ],
    },
  },
  {
    title: 'Sleep cleans your brain',
    slides: [
      { html: `<span class="tag">Brain fact #3</span><h1>Your brain <span class="hl">takes out the trash</span> while you sleep.</h1><div class="art">${A.sleepClean()}</div>` },
      { html: `<h2>The night shift cleaning crew.</h2><p style="margin-top:36px">In sleeping mice, the space between brain cells grew by about <strong>60%</strong>. That lets fluid rush through and wash waste away.</p><p style="margin-top:28px">Scientists call it the <strong>glymphatic system</strong>.</p><div class="art">${A.sleepClean()}</div>`, src: 'Xie et al., Science 2013' },
      { html: `<h2>What gets cleaned?</h2><p style="margin-top:36px">Including <strong>beta-amyloid</strong>, a protein that builds up in Alzheimer's disease.</p><p style="margin-top:28px">And while the crew cleans, your brain also <strong>replays the day</strong> and moves memories into long-term storage.</p><div class="art"><svg viewBox="0 0 936 420">${A.brainMark(468, 220, 0.85)}</svg></div>`, src: 'Xie et al., 2013 · Diekelmann & Born, 2010' },
      { html: `<span class="tag sun">Daily brain tip</span><h2>Give the crew time to work.</h2><ul class="tips"><li><strong>7 to 9 hours</strong> for most adults.</li><li><strong>Same bedtime</strong>, even at weekends.</li><li><strong>Screens away</strong> 30 to 60 minutes before bed.</li><li><strong>Cool, dark room.</strong></li></ul>` },
      cta('Dopamine is not the pleasure molecule.'),
    ],
    caption: `Pulling an all-nighter? Your brain's cleaning crew can't do its job. 🌙🧹

During sleep, the space between brain cells widens and fluid flushes out waste, including beta-amyloid, linked to Alzheimer's. Meanwhile your brain files the day into long-term memory.

Daily tip: 7 to 9 hours, same bedtime, screens away before bed.

Tag the friend who sleeps 4 hours a night 😴
Content presented by my AI twin. Sources on the slides.`,
    hashtags: '#sleep #neuroscience #brainhealth #sleeptips #glymphatic #science #health #wellness #brainfacts #didyouknow',
    tiktok: {
      hook: 'Every night, your brain gets power-washed.',
      script: [
        ['0–3s', 'Hook, lights dim behind the twin', '"Every night, your brain gets power-washed."'],
        ['3–15s', 'Brain animation, fluid waves', '"In sleeping mice, the space between brain cells widened by about 60%, so fluid could flush out waste. It\'s called the glymphatic system."'],
        ['15–25s', 'Text: beta-amyloid', '"That waste includes beta-amyloid, a protein that builds up in Alzheimer\'s."'],
        ['25–33s', 'Memory icons sliding into a box', '"And while it cleans, your brain replays your day and stores it as memory."'],
        ['33–42s', 'Checklist', '"Seven to nine hours, same bedtime, screens away. Follow for more."'],
      ],
    },
  },
  {
    title: 'Dopamine is about wanting',
    slides: [
      { html: `<span class="tag">Brain fact #4</span><h1>Dopamine isn't pleasure.<br><span class="hl">It's "I want more."</span></h1><div class="art">${A.phone()}</div>` },
      { html: `<h2>It's a prediction machine.</h2><p style="margin-top:36px">Dopamine neurons fire hardest when a reward is <strong>better than expected</strong>. Expected rewards barely move them. A missing reward makes them go quiet.</p><div class="art">${A.dopamine()}</div>`, src: 'Schultz, Dayan & Montague, Science 1997' },
      { html: `<h2>Why your phone<br>hooks you.</h2><p style="margin-top:36px">Every refresh might bring a like, a message, or nothing. <strong>Unpredictable rewards</strong> keep that prediction signal firing.</p><p style="margin-top:28px">It's the same trick slot machines use.</p><div class="art">${A.phone()}</div>` },
      { html: `<span class="tag sun">Daily brain tip</span><h2>Make dopamine work for you.</h2><ul class="tips"><li><strong>Split big goals</strong> into small, visible wins.</li><li><strong>Tick them off.</strong> Progress you can see is motivating.</li><li><strong>Silence non-essential notifications</strong> for one day. Notice the difference.</li></ul>` },
      cta('Why your brain loves a good story.'),
    ],
    caption: `Dopamine is often called the pleasure molecule. It's closer to the "I want more" molecule. 📱🧠

Dopamine neurons fire most when something is better than you expected. That's why unpredictable rewards, like notifications, are so hard to resist.

Daily tip: break your goal into tiny wins, tick them off, and silence your notifications for a day.

Would you try a no-notification day? Yes or no 👇
Content presented by my AI twin. Sources on the slides.`,
    hashtags: '#dopamine #neuroscience #motivation #productivity #psychology #brain #screentime #habits #sciencetok #brainfacts',
    tiktok: {
      hook: 'Dopamine is NOT the pleasure chemical.',
      script: [
        ['0–3s', 'Hook, twin shakes head', '"Dopamine is not the pleasure chemical."'],
        ['3–15s', 'Spike graph, three panels', '"Dopamine neurons fire most when a reward is better than you expected. If you saw it coming, they barely react. If it doesn\'t come, they drop."'],
        ['15–27s', 'Phone with notification badge', '"That\'s why your phone hooks you. Each refresh might bring something, or nothing. Unpredictable rewards keep dopamine firing."'],
        ['27–40s', 'Checklist ticking', '"Use it instead: split your goals into tiny wins and tick them off. And try one day with notifications off. Follow for more."'],
      ],
    },
  },
];
