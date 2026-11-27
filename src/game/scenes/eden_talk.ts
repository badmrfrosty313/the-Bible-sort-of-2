// Every conversation in Eden. Canon lines follow docs/script (recovered from the original
// project); new material is marked in docs/narrative.md.
import type { Eden } from './eden';
import { G } from '../ctx';
import { LOC } from './eden_map';

const F = (k: string) => G.flag(k);
const named = (id: string) => G.save.names[id];
function setName(s: Eden, id: string, name: string) { G.save.names[id] = name; s.a[id].label = name; s.sfx('pickup'); }
function explored(id: string) { if (!F(`talked_${id}`)) { G.set(`talked_${id}`); G.inc('explored'); } }

/** Called after each naming to check for the eagle finale. */
function namingProgress(s: Eden) {
  const left = ['cow', 'turtle', 'lion', 'elephant'].filter((a) => !named(a));
  if (left.length === 0 && !F('eagleReady')) { G.set('eagleReady'); s.showHint('One left. The eagle.'); }
  G.checkpoint('eden_naming');
}

// ===================================================================== animals
export async function cow(s: Eden) {
  if (s.isEve) return eveName(s, 'cow');
  const c = s.a.cow;
  if (s.phase === 'naming' && !named('cow')) {
    c.state = 'moo'; s.sfx('moo'); await s.say('cow', 'Moooo.'); c.state = '';
    await s.say('adam', 'I know this one.', { expr: 'proud' });
    await s.say('godoff', 'Really?');
    const ch = await s.choose(['Moo', 'Grass Dog', 'Big', 'Wednesday'], { title: 'Name the cow' });
    if (ch === 0) {
      await s.say('adam', 'Moo.', { expr: 'proud' });
      await s.say('godoff', 'You named it after the noise it makes?');
      c.state = 'moo'; s.sfx('moo'); await s.say('cow', 'Moo.'); c.state = '';
      await s.say('adam', 'Yes.', { expr: 'proud' });
      await s.say('godoff', "[p]...Actually, that one's defensible.");
      setName(s, 'cow', 'Moo');
    } else if (ch === 1) {
      await s.say('adam', 'Grass Dog.', { expr: 'proud' });
      await s.say('godoff', "There's no such thing as a dog yet.");
      await s.say('adam', 'Grass Dog.', { expr: 'proud' });
      await s.say('godoff', 'You are going to be very confused later.');
      setName(s, 'cow', 'Grass Dog');
    } else if (ch === 2) {
      await s.say('adam', 'Big.', { expr: 'proud' });
      await s.say('godoff', "Wait until you meet the elephant.");
      setName(s, 'cow', 'Big');
    } else {
      await s.say('adam', 'Wednesday.', { expr: 'proud' });
      await s.say('godoff', 'Wednesday?');
      await s.say('adam', 'Wednesday.', { expr: 'proud' });
      await s.say('godoff', "That's not even a— [p]Days don't technically have names yet either.");
      await s.say('godoff', '[p]Never mind.');
      setName(s, 'cow', 'Wednesday');
      G.achieve('wednesday');
    }
    return namingProgress(s);
  }
  if (!F('cowMet')) {
    G.set('cowMet'); explored('cow');
    await s.say('adam', 'Hello.', { expr: 'happy' });
    c.state = 'moo'; s.sfx('moo'); await s.say('cow', 'Moooooo.'); c.state = '';
    await s.wait(0.8);
    await s.say('adam', '[p]...Adam.', { expr: 'blank' });
    c.state = 'moo'; s.sfx('moo', { pitch: 1.1 }); await s.say('cow', 'Moo.'); c.state = '';
    s.adam.doEmote('idea', 1);
    await s.say('adam', 'Good.', { expr: 'proud' });
    await s.wait(0.5);
    await s.say('adam', 'We understand each other.', { expr: 'proud' });
  } else {
    const n = G.inc('cowRepeat');
    c.state = 'moo'; s.sfx('moo', { pitch: 0.95 }); await s.say('cow', ['Moooo.', 'Moo.', 'Mooooooooo.', '...Moo.'][n % 4]); c.state = '';
    await s.say('adam', ['You already told me that.', 'Moo to you also.', 'You talk a lot.', 'I know. I know.'][n % 4], { expr: n % 2 ? 'happy' : 'blank' });
  }
}

export async function turtle(s: Eden) {
  if (s.isEve) return eveName(s, 'turtle');
  const t = s.a.turtle;
  t.wander = null;
  const rockSeen = !!F('rockSeen');
  if (s.phase === 'naming' && !named('turtle')) {
    const opts = rockSeen ? ['Moving Rock', 'Small Ground', 'Round', 'Other Rock'] : ['Slow', 'Shell', 'Round', 'Small'];
    await s.say('godoff', 'This one?');
    const ch = await s.choose(opts, { title: 'Name the turtle' });
    const name = opts[ch];
    await s.say('adam', `${name}.`, { expr: 'proud' });
    setName(s, 'turtle', name);
    if (rockSeen) {
      if (name === 'Moving Rock') {
        await s.wait(0.8);
        await s.say('godoff', '[p]...Of course you did.');
        G.achieve('moving_rock');
      } else {
        await s.wait(0.6);
        t.walkTo(t.x + 4, t.y, 2);
        await s.say('adam', 'Moving rock.', { expr: 'think' });
        await s.say('godoff', "That's not what you picked.");
        await s.say('adam', 'Moving rock.', { expr: 'blank' });
      }
    } else {
      const react: Record<string, string> = { Slow: 'Accurate. Unkind, but accurate.', Shell: "It's mostly shell, so... sure.", Round: 'It is round.', Small: 'Fine. Small.' };
      await s.say('godoff', react[name]);
    }
    t.wander = { cx: LOC.turtle.x, cy: LOC.turtle.y, r: 30, t: 2, pause: 3 };
    return namingProgress(s);
  }
  explored('turtle');
  if (rockSeen && F('rockDone') && F('turtleMovingRock')) {
    await s.say('adam', 'You are confusing.', { expr: 'confused' });
    return;
  }
  if (rockSeen) {
    G.set('turtleMovingRock');
    await t.walkTo(t.x + 3, t.y, 3);
    s.adam.eyes = 'wide';
    await s.say('adam', 'Rock moves.', { expr: 'shock' });
    await t.walkTo(t.x + 3, t.y, 3);
    s.adam.eyes = null;
    await s.say('adam', 'Rock?', { expr: 'think' });
    await s.wait(1.2);
    await s.say('adam', 'Moving rock.', { expr: 'proud' });
  } else if (F('turtleMet')) {
    t.state = 'hide'; await s.wait(0.8); t.state = '';
    await s.say('adam', ['Slow friend.', 'Still slow.', 'Gone? Not gone.'][G.inc('turtleRepeat') % 3], { expr: 'happy' });
  } else {
    G.set('turtleMet');
    s.adam.action = 'crouch';
    await s.say('adam', 'Hello.', { expr: 'happy' });
    t.state = 'hide'; s.sfx('pop', { pitch: 0.6 });
    await s.wait(1.2);
    await s.say('adam', 'Gone?', { expr: 'sad' });
    t.state = 'peek'; await s.wait(0.6); t.state = '';
    await s.say('adam', 'Not gone.', { expr: 'happy' });
    await t.walkTo(t.x + 3, t.y, 3);
    await s.say('adam', 'Slow.', { expr: 'think' });
    await t.walkTo(t.x + 3, t.y, 3);
    await s.say('adam', 'Very slow.', { expr: 'think' });
    await s.say('adam', 'You carry this?', { expr: 'confused' });
    await t.walkTo(t.x + 3, t.y, 3);
    await s.say('adam', '[p]...That seems heavy.', { expr: 'sad' });
    s.adam.action = 'none';
  }
  t.wander = { cx: LOC.turtle.x, cy: LOC.turtle.y, r: 30, t: 2, pause: 3 };
}

export async function lion(s: Eden) {
  if (s.isEve) return eveName(s, 'lion');
  const l = s.a.lion;
  const roar = async () => { l.state = 'roar'; s.sfx('roar'); G.game.shake(3); await s.wait(1.2); l.state = ''; };
  if (s.phase === 'naming' && !named('lion')) {
    l.state = 'growl'; s.sfx('growl');
    await s.say('adam', 'No.', { expr: 'scared' });
    l.state = '';
    await s.say('godoff', 'It still needs a name.');
    const ch = await s.choose(['No', 'Loud', 'Hair Mouth', 'Do Not'], { title: 'Name the lion' });
    if (ch === 3) {
      await s.say('adam', 'Do Not.', { expr: 'stern' });
      await s.say('godoff', "That's an instruction.");
      await s.say('adam', 'Do Not.', { expr: 'stern' });
      await roar();
      s.adam.action = 'point';
      await s.say('adam', 'See?', { expr: 'proud' });
      s.adam.action = 'none';
      await s.say('godoff', '[p]...Fine.');
      setName(s, 'lion', 'Do Not'); G.achieve('do_not');
    } else if (ch === 2) {
      await s.say('adam', 'Hair Mouth.', { expr: 'proud' });
      await s.say('godoff', "That's— [p]...");
      await s.say('godoff', 'I hate that I understand it.');
      setName(s, 'lion', 'Hair Mouth');
    } else if (ch === 1) {
      await s.say('adam', 'Loud.', { expr: 'proud' });
      await roar();
      await s.say('godoff', 'It agrees.');
      setName(s, 'lion', 'Loud');
    } else {
      await s.say('adam', 'No.', { expr: 'stern' });
      await s.say('godoff', '"No" is not a name, it\'s an opinion.');
      await s.say('adam', 'No.', { expr: 'stern' });
      await s.say('godoff', 'Okay. The lion is called No.');
      setName(s, 'lion', 'No');
    }
    return namingProgress(s);
  }
  explored('lion');
  const n = G.inc('lionTalks');
  if (n === 1) {
    l.state = 'growl'; s.sfx('growl'); await s.wait(0.8);
    await s.say('adam', 'Hello.', { expr: 'happy' });
    await roar();
    await s.adam.walkTo(s.adam.x - (l.x > s.adam.x ? 14 : -14), s.adam.y, 40);
    await s.wait(1.4);
    await s.say('adam', 'No.', { expr: 'scared' });
  } else if (n === 2) {
    await s.say('adam', 'We have spoken.', { expr: 'stern' });
    l.state = 'growl'; s.sfx('growl'); await s.wait(1); l.state = '';
    await s.say('adam', 'We disagree.', { expr: 'stern' });
  } else {
    await s.adam.walkTo(s.adam.x + (l.x > s.adam.x ? 4 : -4), s.adam.y, 20);
    l.state = 'growl'; await s.wait(0.5);
    s.adam.doEmote('sweat');
    await s.say('adam', 'Goodbye.', { expr: 'scared' });
    l.state = '';
  }
}

export async function elephant(s: Eden) {
  if (s.isEve) return eveName(s, 'elephant');
  const e = s.a.elephant;
  e.wander = null;
  const trumpet = async () => { e.state = 'trumpet'; s.sfx('trumpet'); await s.wait(1); e.state = ''; };
  if (s.phase === 'naming' && !named('elephant')) {
    s.adam.facing = 'up';
    await s.say('adam', 'Big.', { expr: 'shock' });
    await s.say('godoff', "We've already established that.");
    const ch = await s.choose(['Very Big', 'Five Legs', 'Long Face', 'Kevin'], { title: 'Name the elephant' });
    if (ch === 1) {
      await s.say('adam', 'Five Legs.', { expr: 'proud' });
      await s.say('godoff', 'Four.');
      s.adam.action = 'point';
      await s.say('adam', 'Five.', { expr: 'stern' });
      await s.say('godoff', "That's its nose.");
      s.adam.action = 'none';
      await s.wait(1);
      await s.say('adam', 'That is too much nose.', { expr: 'confused' });
      setName(s, 'elephant', 'Five Legs');
    } else if (ch === 3) {
      await s.say('adam', 'Kevin.', { expr: 'proud' });
      await s.say('godoff', 'Where did you get Kevin?');
      s.adam.action = 'shrug';
      await s.wait(1.4);
      s.adam.action = 'none';
      setName(s, 'elephant', 'Kevin');
      G.achieve('kevin');
    } else if (ch === 0) {
      await s.say('adam', 'Very Big.', { expr: 'proud' });
      await trumpet();
      await s.say('godoff', 'Descriptive.');
      setName(s, 'elephant', 'Very Big');
    } else {
      await s.say('adam', 'Long Face.', { expr: 'sad' });
      await s.say('godoff', "Don't call it that, it'll get a complex.");
      setName(s, 'elephant', 'Long Face');
    }
    e.wander = { cx: LOC.elephant.x, cy: LOC.elephant.y, r: 40, t: 3, pause: 3 };
    return namingProgress(s);
  }
  explored('elephant');
  if (F('elephantCounted')) {
    const n = G.inc('elephantRepeat');
    await trumpet();
    await s.say('adam', ['Still five.', 'Five. I checked.', 'Too much nose.'][n % 3], { expr: 'proud' });
    e.wander = { cx: LOC.elephant.x, cy: LOC.elephant.y, r: 40, t: 3, pause: 3 };
    return;
  }
  G.set('elephantCounted');
  s.adam.facing = 'up';
  await s.wait(0.5);
  await trumpet();
  s.adam.doEmote('!', 1);
  await s.say('adam', 'Why are you so much?', { expr: 'shock' });
  await s.say('adam', 'You have...', { expr: 'think' });
  await s.say('adam', 'One.', { expr: 'think' });
  await s.say('adam', 'Two.', { expr: 'think' });
  await s.wait(0.6);
  await s.say('adam', 'Three.', { expr: 'think' });
  await s.say('adam', 'Four.', { expr: 'think' });
  await s.wait(1.2);
  await s.say('adam', '[p]...Five?', { expr: 'confused' });
  await trumpet();
  await s.say('adam', 'I knew it.', { expr: 'proud' });
  e.wander = { cx: LOC.elephant.x, cy: LOC.elephant.y, r: 40, t: 3, pause: 3 };
}

async function eagleHop(s: Eden) {
  const e = s.a.eagle;
  const toSecond = Math.hypot(e.x - LOC.eagleTree.x, e.y - LOC.eagleTree.y) < 40;
  const t = toSecond ? LOC.eaglePerch2 : LOC.eagleTree;
  e.state = 'fly'; s.sfx('screech', { pitch: 1.1, vol: 0.6 });
  e.solid = false;
  const sz = e.z;
  await Promise.all([e.walkTo(t.x + 7, t.y + 1, 90), (async () => { for (let i = 0; i < 30; i++) { e.z = sz + Math.sin((i / 30) * Math.PI) * 30; await s.wait(1 / 40); } })()]);
  e.z = 30;
  e.state = '';
}

export async function eagle(s: Eden) {
  if (s.isEve) return eveName(s, 'eagle');
  const e = s.a.eagle;
  if (s.phase === 'naming' && !F('jeff')) {
    if (!F('eagleReady')) {
      await s.say('adam', 'Hello.', { expr: 'happy' });
      await eagleHop(s);
      await s.say('godoff', 'Save that one for last. Trust me.');
      return;
    }
    return firstJeff(s);
  }
  if (F('jeff')) {
    await s.say('adam', 'Jeff.', { expr: 'happy' });
    e.state = 'screech'; s.sfx('screech'); await s.say('jeff', '*screech*'); e.state = '';
    await s.say('adam', 'Yes.', { expr: 'proud' });
    return;
  }
  explored('eagle');
  if (F('eagleMet')) { await eagleHop(s); s.adam.face(e); await s.say('adam', ['Show-off.', 'Still showing off.', 'Come DOWN.'][G.inc('eagleRepeat') % 3], { expr: 'annoyed' }); return; }
  G.set('eagleMet');
  await s.say('adam', 'Hello.', { expr: 'happy' });
  e.state = 'screech'; s.sfx('screech'); await s.wait(0.8); e.state = '';
  s.adam.action = 'wave';
  await s.say('adam', 'Come down.', { expr: 'happy' });
  s.adam.action = 'none';
  await s.wait(1.2);
  await s.say('adam', 'I am down.', { expr: 'think' });
  await s.say('adam', 'Down is good.', { expr: 'proud' });
  await eagleHop(s);
  s.adam.face(e);
  await s.say('adam', 'Show-off.', { expr: 'annoyed' });
}

async function firstJeff(s: Eden) {
  const e = s.a.eagle;
  e.state = 'screech'; s.sfx('screech'); await s.wait(0.6); e.state = '';
  s.god.visible = true;
  if (Math.hypot(s.god.x - s.adam.x, s.god.y - s.adam.y) > 200) { s.god.x = s.adam.x + 60; s.god.y = s.adam.y + 30; }
  await s.god.walkTo(s.adam.x + 26, s.adam.y + 6, 60);
  s.god.face(s.adam);
  await s.say('god', 'All right.', { expr: 'neutral' });
  await s.say('god', 'Last one.', { expr: 'neutral' });
  s.music(null, 0.5);
  let waited = false;
  const ch = await s.choose(['Jeff', 'Jeff', 'Jeff', 'Jeff'], {
    title: 'Name the eagle',
    timeout: 9,
    onTimeout: () => { waited = true; s.adam.say('Jeff.', 2.4); setTimeout(() => s.god.say("You haven't picked yet.", 2.4), 1300); setTimeout(() => s.adam.say('Jeff.', 2), 3200); },
  });
  void ch; void waited;
  await s.say('god', 'Adam...', { expr: 'tired' });
  s.adam.eyes = 'happy';
  await s.say('adam', 'Jeff.', { expr: 'happy' });
  s.adam.eyes = null;
  s.god.face(e); await s.wait(1);
  e.face(s.god); await s.wait(1);
  s.god.face(s.adam); await s.wait(1);
  await s.say('god', 'You know what?', { expr: 'neutral' });
  s.god.action = 'point'; s.god.face(e);
  await s.say('god', "That's Jeff.", { expr: 'happy' });
  s.god.action = 'none';
  setName(s, 'eagle', 'Jeff');
  G.learn('Jeff');
  G.set('jeff');
  G.achieve('jeff');
  s.music(s.phase === 'naming' ? null : null);
  await s.say('adam', '[w]Jeff![/w]', { expr: 'happy' });
  e.state = 'screech'; s.sfx('screech'); await s.wait(0.6); e.state = '';
  await s.say('adam', 'Jeff.', { expr: 'proud' });
  G.set('namingDone');
  G.store.markChapter('eve');
  G.checkpoint('eve');
  await s.fadeTo(1, 1);
  await s.eveCreation();
}

export async function sheep(s: Eden) {
  if (s.isEve) { await s.say('eve', 'Sheep. Fluffy. Mildly judgmental.', { expr: 'smug' }); return; }
  await s.say('adam', 'Cloud.', { expr: 'happy' });
  s.sfx('moo', { pitch: 2.4, vol: 0.6 });
  await s.say('narrator', 'The cloud says "baa".');
  await s.say('adam', 'Ground cloud.', { expr: 'proud' });
}
export async function rabbit(s: Eden) {
  if (s.isEve) { await s.say('eve', "Rabbit. There are going to be so many of these. I can tell.", { expr: 'skeptical' }); return; }
  const n = G.inc('rabbitTalks');
  await s.say('adam', ['Small jump.', 'Jump jump.', 'You do the same thing as the other one.', 'There are more of you every time I look.'][Math.min(3, n - 1)], { expr: 'happy' });
}
export async function duck(s: Eden) {
  s.sfx('quack');
  if (s.isEve) { await s.say('eve', 'Duck. Lives on water, walks on land, flies. Show-off.', { expr: 'smug' }); return; }
  await s.say('adam', 'Quack.', { expr: 'happy' });
  s.sfx('quack', { pitch: 1.2 });
  await s.say('adam', 'Quack!', { expr: 'proud' });
  await s.say('narrator', 'Adam has learned his first second language.');
}
export async function frog(s: Eden) {
  s.a.frog.state = 'croak'; s.sfx('ribbit');
  await s.wait(0.5); s.a.frog.state = '';
  if (s.isEve) { await s.say('eve', 'Frog. Damp. Confident.', { expr: 'neutral' }); return; }
  await s.say('adam', 'Ribbit?', { expr: 'confused' });
  s.sfx('ribbit', { pitch: 1.3 });
  await s.say('adam', 'Ribbit.', { expr: 'proud' });
}
export async function unicorn(s: Eden) {
  G.achieve('unicorn');
  if (s.isEve) {
    await s.say('eve', 'Unicorn. Oh, it\'s lovely.', { expr: 'happy' });
    await s.say('godoff', "[p]...Don't get attached.");
    await s.say('eve', 'Why?', { expr: 'confused' });
    await s.say('godoff', 'No reason. Boats. Future boat-related reasons.');
    return;
  }
  if (!F('unicornMet')) {
    G.set('unicornMet');
    s.sfx('sparkle');
    await s.say('adam', '[w]...[/w]', { expr: 'shock' });
    await s.say('adam', 'Horse with a stick.', { expr: 'happy' });
    await s.say('godoff', "Oh. You found that one. I'd... enjoy it while it lasts.");
    await s.say('adam', 'Lasts?', { expr: 'confused' });
    await s.say('godoff', "It's a very bad swimmer. Nothing. Forget I said anything.");
  } else await s.say('adam', 'Horse stick.', { expr: 'happy' });
}
export async function platypus(s: Eden) {
  G.achieve('platypus');
  if (s.isEve) { await s.say('eve', "I'm not naming that.", { expr: 'skeptical' }); await s.say('godoff', 'Nobody is naming that.'); return; }
  await s.say('adam', 'Duck?', { expr: 'confused' });
  await s.say('adam', '[p]...Not duck.', { expr: 'confused' });
  await s.say('adam', 'Beaver duck egg.', { expr: 'think' });
  await s.say('godoff', 'Please stop looking at that. It was supposed to be far away.');
}

// ===================================================================== God, Eve, Serpent
export async function talkGod(s: Eden) {
  if (s.isEve) { await s.say('god', "You're doing great. Keep going. I'm mostly here for moral support.", { expr: 'happy' }); return; }
  if (s.phase === 'explore' && F('godCalled')) return s.startNaming();
  if (s.phase === 'explore') {
    const n = G.inc('godTalks');
    const lines = [
      ['god', 'Go on. Explore. Meet some animals.', 'happy'],
      ['god', "Try talking to things. Most of them won't talk back, but it's good practice.", 'neutral'],
      ['god', 'Not the lion. Well. You can try the lion.', 'think'],
      ['god', "I'm not going anywhere. I live here. Technically I live everywhere.", 'neutral'],
    ] as const;
    const l = lines[Math.min(lines.length - 1, n - 1)];
    await s.say(l[0], l[1], { expr: l[2] });
    return;
  }
  if (s.phase === 'naming') {
    const left = ['cow', 'turtle', 'lion', 'elephant'].filter((a) => !named(a));
    if (left.length) await s.say('god', `Still need names for: ${left.map((a) => ({ cow: 'the cow', turtle: 'the turtle', lion: 'the lion', elephant: 'the elephant' } as any)[a]).join(', ')}. Then the eagle.`, { expr: 'neutral' });
    else await s.say('god', 'Just the eagle left. Over by the dead trees, being dramatic.', { expr: 'neutral' });
    return;
  }
  await s.say('god', 'Hm?', { expr: 'neutral' });
}

export async function talkEve(s: Eden) {
  await s.say('eve', "I'm right here, Adam.", { expr: 'neutral' });
}

const EVE_NAMES: Record<string, string> = { cow: 'Cow', turtle: 'Turtle', lion: 'Lion', elephant: 'Elephant', eagle: 'Eagle' };
async function eveName(s: Eden, id: string) {
  const done = F(`eveNamed_${id}`);
  const ac = s.a[id];
  if (done) { await s.say('eve', `${EVE_NAMES[id]}. We've done this one.`, { expr: 'neutral' }); return; }
  const old = named(id) ?? (id === 'eagle' ? 'Jeff' : undefined);
  switch (id) {
    case 'cow':
      await s.say('eve', 'Cow.', { expr: 'neutral' });
      if (old === 'Wednesday') { await s.say('adam', 'Wednesday!', { expr: 'proud' }); await s.say('eve', 'Wednesday is a day. This is a cow.', { expr: 'skeptical' }); await s.say('adam', '[p]...Cow on Wednesday.', { expr: 'think' }); }
      else { await s.say('adam', `${old ?? 'Moo'}!`, { expr: 'proud' }); await s.say('eve', 'Cow.', { expr: 'stern' }); await s.say('adam', '[p]...Cow.', { expr: 'think' }); await s.say('adam', 'Cow is good.', { expr: 'happy' }); }
      break;
    case 'lion':
      ac.state = 'growl'; s.sfx('growl');
      await s.say('eve', 'Lion.', { expr: 'neutral' });
      ac.state = '';
      await s.say('adam', `${old ?? 'No'}.`, { expr: 'scared' });
      await s.say('eve', 'Lion.', { expr: 'stern' });
      ac.state = 'roar'; s.sfx('roar'); G.game.shake(2); await s.wait(1); ac.state = '';
      await s.say('adam', '[q](behind Eve)[/q] Lion.', { expr: 'scared' });
      break;
    case 'elephant':
      await s.say('eve', 'Elephant.', { expr: 'neutral' });
      await s.say('adam', 'Five legs.', { expr: 'stern' });
      await s.say('eve', 'Four legs and a nose.', { expr: 'skeptical' });
      await s.say('adam', 'Too much nose.', { expr: 'stern' });
      await s.wait(0.8);
      await s.say('eve', '[p]...Yeah, actually. Fair.', { expr: 'think' });
      break;
    case 'turtle':
      await s.say('eve', 'Turtle.', { expr: 'neutral' });
      await s.say('adam', 'Moving rock.', { expr: 'proud' });
      await s.say('eve', "It's not a rock.", { expr: 'skeptical' });
      await s.wait(0.6);
      await s.say('adam', '[q]Moving rock.[/q]', { expr: 'sly' });
      break;
    case 'eagle':
      await s.say('eve', 'Eag—', { expr: 'neutral' });
      await s.say('adam', 'JEFF.', { expr: 'proud' });
      ac.state = 'screech'; s.sfx('screech'); await s.wait(0.6); ac.state = '';
      await s.say('eve', '[p]...Okay. Jeff.', { expr: 'tired' });
      await s.say('eve', 'Some things you just let go.', { expr: 'neutral' });
      break;
  }
  G.set(`eveNamed_${id}`);
  s.a[id].label = EVE_NAMES[id] === 'Eagle' ? 'Jeff' : EVE_NAMES[id];
  const n = G.inc('eveNamed');
  s.sfx('pickup');
  if (n >= 3 && !F('godLeft')) await s.godLeaves();
}

export async function serpent(s: Eden) {
  const sp = s.serpent;
  if (F('fallen')) {
    await s.say('serpent', "Don't look at me. I'm a snake. I'm not even supposed to be talking.", { expr: 'smug' });
    return;
  }
  if (!s.isEve) return;
  s.music((await import('../music')).SONGS.SERPENT, 0.5);
  sp.facing = s.eve.x < sp.x ? 'left' : 'right';
  await s.say('serpent', 'Psst. Hey. Lady.', { expr: 'sly' });
  await s.say('serpent', 'Over here. In the tree. No, the [g]other[/g] tree. The forbidden one.', { expr: 'sly' });
  await s.say('eve', '[p]...You have legs.', { expr: 'skeptical' });
  sp.walkTo(sp.x + 3, sp.y, 10); await s.wait(0.3); sp.walkTo(sp.x - 3, sp.y, 10);
  await s.say('serpent', 'Thank you for noticing. Four of them. Custom.', { expr: 'smug' });
  await s.say('serpent', 'Name\'s Serpent. Hssss. Sorry. Verbal tic.', { expr: 'happy' });
  await s.say('serpent', 'So. Have you tried the fruit?', { expr: 'sly' });
  let c = await s.choose(['What fruit?', "We're not allowed.", 'Who are you, really?']);
  if (c === 0) await s.say('serpent', '[w]THIS[/w] fruit. Golden. Glowing. Knowledge-flavored.', { expr: 'happy' });
  else if (c === 1) {
    await s.say('serpent', 'Not allowed? Did He say you weren\'t [g]allowed[/g]? Or did He say "don\'t"?', { expr: 'sly' });
    await s.say('eve', 'He said "don\'t".', { expr: 'stern' });
    await s.say('serpent', 'Mm. "Don\'t." Very open to interpretation.', { expr: 'smug' });
  } else await s.say('serpent', 'Just a humble snake with an interest in fruit and a [g]great[/g] pair of legs.', { expr: 'smug' });
  await s.say('serpent', "Here's the pitch. One bite and you'll know everything. Good. Evil. Taxes.", { expr: 'sly' });
  await s.say('eve', 'What are taxes?', { expr: 'confused' });
  await s.say('serpent', "Exactly. You don't even know what you don't know.", { expr: 'smug' });
  c = await s.choose(["That's actually a good point.", "God said we'd die.", "I'm going to go ask God."]);
  if (c === 1) {
    await s.say('serpent', 'Die? Pfft. You will not surely die.', { expr: 'happy' });
    await s.say('serpent', "You'll just... understand things. Like how you're naked.", { expr: 'sly' });
    await s.say('eve', "What's naked?", { expr: 'confused' });
    await s.say('serpent', 'Ha! Oh, you\'ll find out.', { expr: 'happy' });
  } else if (c === 2) {
    await s.say('serpent', "He's in the theater. On his break. You want to bother Him on his [g]break[/g]?", { expr: 'sly' });
    s.eve.facing = 'down'; await s.wait(1);
    await s.say('eve', '[p]...No.', { expr: 'sad' });
  } else await s.say('serpent', "I'm full of them. Mostly fruit-related.", { expr: 'smug' });
  await s.say('serpent', 'Go on. Locally sourced. Literally. It\'s right here.', { expr: 'sly' });
  let refused = 0;
  for (;;) {
    const opts = refused === 0 ? ['Eat the fruit', "Don't eat the fruit"] : ['Eat the fruit', 'Eat the fruit'];
    c = await s.choose(opts, { title: refused ? 'The script insists' : undefined });
    if (c === 0 || refused) break;
    refused++;
    await s.say('eve', "No. I'm not doing it.", { expr: 'stern' });
    await s.wait(1);
    await s.say('serpent', 'Okay.', { expr: 'neutral' });
    await s.wait(1.4);
    await s.say('serpent', "So here's the thing. It's kind of in the script.", { expr: 'embarrassed' });
    await s.say('eve', 'The what?', { expr: 'confused' });
    await s.say('serpent', 'Long book. Very popular. You\'re in it. Early on.', { expr: 'sly' });
  }
  s.eve.action = 'eat'; s.eve.holdColor = '#e8b030';
  s.sfx('chomp');
  await s.wait(1.2);
  s.eve.action = 'none'; s.eve.holdColor = undefined;
  await s.wait(1.2);
  await s.say('eve', 'Huh.', { expr: 'neutral' });
  await s.wait(0.8);
  await s.say('eve', 'Oh.', { expr: 'think' });
  await s.wait(0.6);
  await s.say('eve', '[s]Oh no.[/s]', { expr: 'shock' });
  // Adam comes over
  s.follower = null;
  const ad = s.adam;
  await ad.walkTo(s.eve.x - 18, s.eve.y + 4, 50);
  ad.face(s.eve); s.eve.face(ad);
  await s.say('eve', 'Adam. Come here. Try this.', { expr: 'embarrassed' });
  await s.say('adam', 'Food?', { expr: 'happy' });
  await s.say('eve', 'Just eat it.', { expr: 'embarrassed' });
  ad.facing = 'down';
  await s.wait(1);
  await s.say('adam', '[p]...', { expr: 'think' });
  ad.face(s.eve);
  await s.say('adam', 'Pretty lady said.', { expr: 'happy' });
  ad.action = 'eat'; ad.holdColor = '#e8b030'; s.sfx('chomp');
  await s.wait(1.1);
  ad.action = 'none'; ad.holdColor = undefined;
  await s.say('serpent', 'Pleasure doing business.', { expr: 'smug' });
  await s.theFall();
}

// ===================================================================== the Rock
export async function rock(s: Eden) {
  if (s.isEve) {
    await s.say('adam', 'Rock. My friend.', { expr: 'happy' });
    await s.say('eve', "[p]...That's a rock, Adam.", { expr: 'skeptical' });
    await s.say('adam', 'I know.', { expr: 'proud' });
    return;
  }
  if (F('fallen')) { await s.say('adam', 'Rock. Things are different now.', { expr: 'sad' }); await s.say('adam', 'You are the same.', { expr: 'happy' }); await s.say('adam', 'Good.', { expr: 'proud' }); return; }
  G.set('rockSeen');
  explored('rock');
  if (F('rockDone')) {
    if (s.phase === 'naming' && !F('rockNameTried')) {
      G.set('rockNameTried');
      await s.say('adam', 'I can name things now.', { expr: 'proud' });
      await s.wait(1);
      const p = s.choose(['Rock', 'Friend', 'Adam', 'Jeff']);
      await s.wait(0.5);
      s.dlg.choice = null;
      s.music(null, 0.05);
      G.game.shake(4);
      await s.say('godoff', '[s]DON\'T.[/s]');
      s.music((await import('../music')).SONGS.NAMING, 1);
      void p;
      return;
    }
    const n = G.inc('rockRepeat');
    if (n === 1) { await s.say('adam', 'Hello, Rock.', { expr: 'happy' }); await s.say('godfar', '[s]NO.[/s]'); s.adam.mouth = 'smile'; await s.wait(1); s.adam.mouth = null; }
    else { await s.say('adam', 'Rock.', { expr: 'happy' }); await s.wait(1.2); await s.say('adam', 'Good.', { expr: 'proud' }); }
    return;
  }
  const prevMusic = G.game.audio.currentSong;
  s.music(null, 1.5); // the Rock deserves silence
  const stage = Number(F('rockStage') ?? 0);
  const A = (t: string, e: any = 'blank') => s.say('adam', t, { expr: e });
  const beat = (n = 0.9) => s.wait(n);
  const resumeMusic = async () => { const S = (await import('../music')).SONGS; s.music(prevMusic === 'naming' ? S.NAMING : S.EDEN, 2); };

  if (stage === 0) {
    await A('Hello.', 'happy');
    await beat(1.4);
    await A('Adam.', 'happy');
    await beat(1.4);
    s.adam.mouth = 'smile';
    await A('You are quiet.', 'happy');
    await beat();
    await A('God is not quiet.', 'think');
    s.adam.facing = 'left'; await beat(0.5); s.adam.facing = 'right'; await beat(0.5); s.adam.face(s.adam); s.adam.facing = 'up';
    await A('God knows many words.', 'think');
    await A('I know Adam.', 'proud');
    await beat();
    await A('And God.', 'proud');
    await beat();
    await A('And tree.', 'proud');
    s.adam.action = 'point';
    await A('Tree.', 'happy');
    s.adam.action = 'none';
    await A('You are not tree.', 'think');
    await beat(1.2);
    await A('Good.', 'proud');
    s.adam.mouth = null;
  }
  if (stage <= 1) {
    const c = await s.choose(['KEEP TALKING', 'LEAVE']);
    if (c === 1) { G.set('rockStage', 1); await resumeMusic(); return; }
    s.adam.action = 'sit';
    await A('There is also apple.', 'think');
    await beat();
    await A('Apple is food.', 'proud');
    await beat();
    await A('I learned that after I ate it.', 'proud');
    await A('You should not eat the stick.', 'stern');
    await beat();
    await A('It is not food.', 'stern');
    await beat(1.3);
    await A('I learned that too.', 'sad');
    const c2 = await s.choose(['KEEP TALKING', 'PLEASE STOP']);
    if (c2 === 1) {
      await A('Stop.', 'think');
      s.adam.eyes = 'happy';
      await A('That is another word.', 'proud');
      s.adam.eyes = null;
      await beat();
      await A('God says it to me.', 'happy');
      await s.say('narrator', 'And he continues anyway.');
    }
    s.adam.action = 'hands';
    await A('I have hands.', 'shock');
    await A('Two.', 'think');
    await beat();
    await A('I think.', 'confused');
    s.adam.action = 'sit';
    await A('You have no hands.', 'sad');
    await beat();
    await A('That seems difficult.', 'sad');
    await A('I can help.', 'proud');
    s.adam.action = 'crouch';
    s.sfx('thud', { vol: 0.5, pitch: 0.7 }); G.game.shake(1.5);
    await beat(0.8);
    await s.say('narrator', 'The Rock moves approximately two inches.');
    s.adam.action = 'sit';
    await A('There.', 'proud');
    await beat();
    await A('Better.', 'happy');
  }
  if (stage <= 2) {
    s.adam.action = 'sit';
    const c = await s.choose(['ASK WHAT IT IS', 'TELL IT ABOUT GOD', 'TELL IT ABOUT ADAM', 'LEAVE']);
    if (c === 3) { G.set('rockStage', 2); s.adam.action = 'none'; await resumeMusic(); return; }
    if (c === 0) {
      await A('What are you?', 'think');
      await beat(1.6);
      await A('You do not know.', 'sad');
      await A('I did not know either.', 'sad');
      await beat();
      await A('Then God said Adam.', 'happy');
      await A('Adam.', 'proud');
      await beat(2);
      await A('Hmm.', 'think');
    } else if (c === 1) {
      await A('God made everything.', 'proud');
      await A('Tree.', 'happy');
      await A('Apple.', 'happy');
      await A('Adam.', 'proud');
      await beat(1.6);
      await A('Probably you.', 'think');
      await A('God knows things before I ask.', 'think');
      await beat();
      await A('Sometimes I ask anyway.', 'sly');
      await beat();
      await A('He makes a face.', 'tired');
      await s.say('narrator', "Adam attempts God's exhausted expression. It is terrible.");
    } else {
      await A('Adam is me.', 'proud');
      await beat();
      await A('I learned that first.', 'proud');
      await A('For a long time it was all I knew.', 'think');
      await beat();
      await A('It was enough.', 'proud');
    }
    await A('I saw a bird.', 'happy');
    await beat();
    await A('It went up.', 'shock');
    await A('I cannot do that.', 'sad');
    await A('You cannot either.', 'happy');
    await beat();
    await A('We have that.', 'proud');
    // ---- Part 2
    const d = await s.choose(['CONTINUE', 'FOR THE LOVE OF GOD, WALK AWAY']);
    if (d === 1) {
      s.adam.facing = 'left'; await beat(0.5); s.adam.facing = 'right';
      await A('God?', 'think');
      await beat(1.6);
      await A('He is busy.', 'happy');
      await s.say('narrator', 'And he continues.');
    }
    s.adam.facing = 'up';
    await A('Do you think the sky ends?', 'think');
    await beat(1.4);
    await A('I asked God.', 'think');
    await beat();
    await A('He said no.', 'shock');
    await beat(1.6);
    await A('That seems excessive.', 'confused');
    await A('There are many trees.', 'think');
    await beat();
    await A('One tree would have been easier.', 'think');
    await A('But then everyone would be at the same tree.', 'think');
    await beat(1.6);
    await A('Maybe God is right.', 'proud');
    await beat();
    await A('[q]Do not tell Him I said that.[/q]', 'sly');
    await beat(1.6);
    await A('I knew I could trust you.', 'happy');
    await s.choose(['KEEP GOING', 'I HAVE MADE A TERRIBLE MISTAKE']);
    s.adam.action = 'sit';
    await A('I think God likes me.', 'happy');
    await beat();
    await A('He makes this face sometimes.', 'tired');
    await A('I do not know what it means.', 'think');
    await beat();
    await A('Maybe happy.', 'happy');
    await s.say('godoff', "It isn't.");
    s.adam.facing = 'left'; s.adam.doEmote('!', 1); await beat(0.5); s.adam.facing = 'right'; await beat(0.5);
    await A('He hears very well.', 'scared');
    await A('[q]Very well.[/q]', 'scared');
    await A('Do you think God made you before me?', 'think');
    await beat(1.4);
    await A('Probably.', 'think');
    await beat();
    await A('You seem older.', 'think');
    await A('Not bad old.', 'happy');
    await beat();
    await A('Just...', 'think');
    await beat(1.2);
    await A('Rock old.', 'proud');
    await A('I am Adam old.', 'proud');
    await A('Adam old is not very old.', 'sad');
    await beat(1.2);
    await A('Everything happened before me.', 'think');
    await A('Tree was here.', 'think');
    s.adam.facing = 'up';
    await A('Sky was here.', 'think');
    s.adam.facing = 'left';
    await A('You were here.', 'think');
    s.adam.facing = 'down';
    await A('Then Adam.', 'blank');
    await beat(1.6);
    await A('That is strange.', 'sad');
    await beat(1.4);
    await A('But now I am here.', 'happy');
    await A('So that is good.', 'proud');
    const e = await s.choose(['TELL THE ROCK A SECRET', 'ASK IF YOU ARE FRIENDS', 'LEAVE BEFORE THIS GETS WEIRDER']);
    if (e === 0) {
      s.adam.facing = 'left'; await beat(0.4); s.adam.facing = 'right'; await beat(0.4);
      await A('[q]I ate the stick twice.[/q]', 'sly');
      await beat();
      await A('[q]God only saw once.[/q]', 'sly');
      await beat(1.2);
      await A('Good.', 'proud');
    } else if (e === 1) {
      await A('Are we friends?', 'think');
      await beat(2.6);
      await A('I think yes.', 'happy');
      await beat();
      await A('I have never had a friend.', 'think');
      await A('I have also never not had a friend.', 'confused');
      await A('This is difficult.', 'confused');
      await A('You understand.', 'happy');
    } else {
      s.adam.action = 'none';
      await beat(0.6);
      s.adam.action = 'sit';
      await A('One more thing.', 'happy');
    }
    await A('God says I need to learn.', 'think');
    await beat();
    await A('I think I am learning.', 'proud');
    await A('Adam. God. Tree. Apple. Bird. Hand. Sky.', 'think');
    await s.say('narrator', 'He runs out of fingers. He starts over using the same fingers.');
    await A('Food. Stop. Up. Down.', 'think');
    s.adam.action = 'point';
    await beat(1.6);
    await A('[p]And you.', 'happy');
    s.adam.action = 'sit';
    // ---- Part 3: payoff
    const god = s.god;
    god.visible = true;
    god.x = LOC.rock.x + 90; god.y = LOC.rock.y + 10;
    await god.walkTo(LOC.rock.x + 26, LOC.rock.y + 10, 45);
    god.face(s.adam);
    await beat(0.8);
    await s.say('god', 'Adam.', { expr: 'neutral' });
    s.adam.face(god);
    await s.say('adam', 'God.', { expr: 'happy' });
    god.action = 'hands';
    await s.say('god', 'What are you doing?', { expr: 'confused' });
    god.action = 'none';
    s.adam.action = 'shrug';
    await s.say('adam', 'Talking.', { expr: 'blank' });
    s.adam.action = 'sit';
    await s.say('god', 'To that?', { expr: 'skeptical' });
    await beat(1);
    god.action = 'crouch';
    await beat(1);
    await s.say('god', "That's a rock, Adam.", { expr: 'neutral' });
    await beat(1.6);
    s.adam.facing = 'left'; await beat(0.6); s.adam.face(god); await beat(0.6); s.adam.facing = 'left'; await beat(0.8);
    s.adam.doEmote('idea', 1.4);
    s.adam.eyes = 'happy';
    await A('Rock.', 'happy');
    await beat();
    await A('Rock.', 'happy');
    await s.say('god', 'Yes.', { expr: 'neutral' });
    await A('I know another word.', 'proud');
    await s.say('god', 'You do.', { expr: 'proud' });
    s.adam.eyes = null;
    await A('Rock.', 'happy');
    god.action = 'none';
    await s.say('god', 'Come on.', { expr: 'happy' });
    G.set('rockDone');
    G.achieve('rock');
    G.learn('Rock');
    s.adam.action = 'none';
    await Promise.all([god.walkTo(god.x + 30, god.y + 6, 30), s.adam.walkTo(s.adam.x + 22, s.adam.y + 8, 30)]);
    s.adam.facing = 'left';
    await beat(0.6);
    await A('Bye, Rock.', 'happy');
    god.facing = 'right';
    await beat(1.6);
    await god.walkTo(god.x + 40, god.y, 40);
    await resumeMusic();
    // God returns to his spot, unless the quest is underway
    god.walkTo(s.phase === 'naming' ? s.adam.x + 40 : LOC.god.x, s.phase === 'naming' ? s.adam.y : LOC.god.y, 60);
  }
}

// ===================================================================== curiosity
export async function stick(s: Eden) {
  if (s.isEve) { await s.say('eve', "A stick with bite marks in it. I'm not going to ask.", { expr: 'skeptical' }); return; }
  const n = G.inc('stickTimes');
  if (n === 1) {
    await s.say('adam', 'Stick.', { expr: 'happy' });
    s.adam.action = 'eat'; s.adam.holdColor = '#8a6040';
    s.sfx('chomp'); await s.wait(0.7); s.sfx('chomp'); await s.wait(0.5);
    s.adam.action = 'none'; s.adam.holdColor = undefined;
    await s.say('adam', '[p]...Not food.', { expr: 'sad' });
    await s.say('adam', 'I knew that.', { expr: 'sad' });
    G.set('ateStick');
    G.achieve('roughage');
  } else {
    if (n === 2) await s.say('adam', 'No. I learned.', { expr: 'proud' });
    const c = await s.choose(['Throw the stick', 'Eat the stick (again)', 'Leave it']);
    if (c === 1) { await s.say('adam', '[p]...', { expr: 'think' }); await s.say('adam', 'No.', { expr: 'stern' }); await s.say('godoff', 'Thank you.'); return; }
    if (c === 2) return;
    await throwStick(s);
  }
}

/** A tiny physical toy. Dogs do not exist yet... unless you named the cow "Grass Dog". */
async function throwStick(s: Eden) {
  const w = s.world!;
  const it = w.inter.find((i) => i.id === 'stick')!;
  const prop = w.props.find((p) => p.sub === 'stick')!;
  const ad = s.adam;
  const dx = ad.facing === 'left' ? -1 : ad.facing === 'right' ? 1 : 0, dy = ad.facing === 'up' ? -1 : ad.facing === 'down' ? 1 : 0;
  ad.action = 'armsup';
  s.sfx('whoosh');
  await s.wait(0.25);
  ad.action = 'point';
  // fly along an arc, bouncing once; stop early at anything solid
  const x0 = prop.x, y0 = prop.y;
  let tx = x0 + dx * 80, ty = y0 + dy * 60;
  for (let k = 1; k <= 20; k++) { const x = x0 + ((tx - x0) * k) / 20, y = y0 + ((ty - y0) * k) / 20; if (w.blocked(x, y, 2)) { tx = x0 + ((tx - x0) * (k - 1)) / 20; ty = y0 + ((ty - y0) * (k - 1)) / 20; break; } }
  for (let i = 1; i <= 24; i++) {
    const t = i / 24;
    prop.x = x0 + (tx - x0) * t; prop.y = y0 + (ty - y0) * t - Math.sin(t * Math.PI) * 22 * (dy ? 0.3 : 1);
    if (i % 3 === 0) w.spawn('dust', prop.x, prop.y, 1, '#c8a070', 2);
    await s.wait(1 / 40);
  }
  prop.x = tx; prop.y = ty; it.x = tx; it.y = ty;
  s.sfx('thud', { vol: 0.3, pitch: 1.8 });
  ad.action = 'none';
  await s.wait(0.6);
  const cow = s.a.cow;
  if (G.save.names.cow === 'Grass Dog' && cow) {
    cow.stop(); cow.wander = null;
    cow.doEmote('!', 1);
    s.sfx('moo', { pitch: 1.3 });
    await cow.walkTo(tx, ty, 70);
    prop.hidden = true;
    await cow.walkTo(ad.x + (ad.x < tx ? 16 : -16), ad.y, 60);
    prop.hidden = false; prop.x = ad.x + (ad.x < tx ? 10 : -10); prop.y = ad.y + 4; it.x = prop.x; it.y = prop.y;
    cow.doEmote('heart', 1.5);
    await s.say('adam', '[w]Grass Dog![/w]', { expr: 'happy' });
    await s.say('godoff', "That's a cow. Cows don't fetch. I specifically did not make them fetch.");
    await s.say('godoff', '[p]...I hate that this works.');
    G.achieve('fetch');
    G.learn('Fetch');
    cow.wander = { cx: LOC.meadow.x, cy: LOC.meadow.y, r: 50, t: 2, pause: 3 };
    return;
  }
  ad.action = 'point';
  await s.say('adam', 'Stick. Come back.', { expr: 'stern' });
  await s.wait(1.2);
  ad.action = 'none';
  await s.say('adam', 'Stick does not come back.', { expr: 'sad' });
  if (!G.flag('stickThrown')) { G.set('stickThrown'); await s.say('godoff', "Something will, eventually. I'm working on it. It'll have four legs and a lot of enthusiasm."); }
  G.learn('Throw');
}
export async function puddle(s: Eden) {
  if (s.isEve) { await s.say('eve', "A puddle. I look great. That's going to be a problem for Adam.", { expr: 'smug' }); return; }
  G.achieve('reflection');
  s.adam.facing = 'down';
  await s.say('adam', '[w]Adam![/w]', { expr: 'shock' });
  s.adam.action = 'wave'; await s.wait(1); s.adam.action = 'none';
  await s.say('adam', 'Other Adam waves.', { expr: 'happy' });
  await s.say('adam', 'Two Adam.', { expr: 'proud' });
  await s.say('godoff', "That's a reflection. It's just you.");
  await s.say('adam', 'Two Adam.', { expr: 'proud' });
}
export async function knowledgeTree(s: Eden) {
  if (F('fallen')) { await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? "I don't want to look at it." : 'Tree. Bad tree.', { expr: 'sad' }); return; }
  if (s.isEve) {
    if (s.phase === 'serpent') return serpent(s);
    await s.say('eve', 'The Tree of the Knowledge of Good and Evil. He was very specific about this one.', { expr: 'neutral' });
    await s.say('eve', 'It does smell nice, though.', { expr: 'think' });
    return;
  }
  const n = G.inc('treeTalks');
  if (n === 1) {
    s.adam.facing = 'up';
    await s.say('adam', 'Tree.', { expr: 'happy' });
    await s.say('adam', 'Shiny apple.', { expr: 'happy' });
    s.adam.action = 'armsup';
    await s.wait(0.6);
    await s.say('godoff', "[s]Don't.[/s]");
    s.adam.action = 'none';
    await s.say('godoff', "Any tree but that one. That's the Tree of the Knowledge of Good and Evil. Eat from it and you'll die.");
    await s.say('adam', 'Die?', { expr: 'confused' });
    await s.say('godoff', "It's a bad thing. You'd hate it.");
  } else if (n === 2) await s.say('adam', 'Not this tree. Other trees.', { expr: 'proud' });
  else await s.say('adam', 'I am not looking at you.', { expr: 'stern' });
}
export async function sign(s: Eden) {
  await s.say('sign', '[g]DO NOT EAT.[/g]\nThis means you, Adam.\n— Management');
  if (!s.isEve) await s.say('adam', "I can't read.", { expr: 'blank' });
  else await s.say('eve', "He made a sign. He made a sign and he can't read.", { expr: 'skeptical' });
}
export async function burningBush(s: Eden) {
  G.achieve('bush');
  const first = !F('bushMet');
  G.set('bushMet');
  if (first) {
    await s.say('narrator', 'A bush. It is on fire, but it is not consumed.');
    await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? "That's... not normal." : 'Hot.', { expr: 'shock' });
    await s.say('godoff', "Oh, that's not for you. That's for a guy called Moses. Wrong episode.");
    await s.say('godoff', "I'm just keeping it warm.");
  }
  await s.say('narrator', 'Staring into the flames, you feel your progress being written down. In a Book.');
  const c = await s.choose(['Save to a slot', 'Leave the bush alone']);
  if (c === 0) G.game.overlays.push(new (await import('./menus')).SaveLoad('save', () => { G.game.overlays.pop(); }));
}
export async function hole(s: Eden) {
  if (s.isEve) { await s.say('eve', "A hole. Adam has been staring into it, I assume.", { expr: 'neutral' }); return; }
  const n = G.inc('holeTimes');
  s.adam.facing = 'down';
  if (n === 1) { await s.say('adam', 'Hole.', { expr: 'think' }); await s.wait(1.4); await s.say('adam', 'Hole looks back.', { expr: 'scared' }); }
  else await s.say('adam', 'We have an understanding.', { expr: 'stern' });
}
export async function mushrooms(s: Eden) {
  if (s.isEve) { await s.say('eve', "Red with white spots. Even I know not to eat those, and I've been alive for a day.", { expr: 'skeptical' }); return; }
  await s.say('adam', 'Small trees.', { expr: 'happy' });
  await s.say('godoff', "Don't eat those either.");
  await s.say('adam', 'Is anything food?', { expr: 'confused' });
  await s.say('godoff', 'Apples! Apples are food. Most fruit, honestly. Stay away from the one tree.');
}
export async function appleTree(s: Eden) {
  if (s.isEve) { await s.say('eve', 'An apple tree. A regular, allowed apple tree. See, Adam? Options.', { expr: 'smug' }); return; }
  const n = G.inc('apples');
  s.adam.action = 'eat'; s.adam.holdColor = '#d83a3a'; s.sfx('chomp');
  await s.wait(0.9);
  s.adam.action = 'none'; s.adam.holdColor = undefined;
  await s.say('adam', ['Apple.', 'Apple is food.', 'More apple.', 'I am full of apple.', 'Apple.'][Math.min(4, n - 1)], { expr: 'happy' });
}
export async function berries(s: Eden) {
  s.sfx('rustle');
  await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? 'Berries. Purple. Delicious. Allowed.' : 'Small purple food.', { expr: 'happy' });
}
export async function nest(s: Eden) {
  await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? "Eggs. Jeff's eggs? Jeff is a very confusing name for a mother." : 'Round rocks.', { expr: 'think' });
  if (!s.isEve) await s.say('godoff', 'Eggs. Leave them alone or Jeff will have words.');
}
export async function pond(s: Eden) {
  s.sfx('splash', { vol: 0.5 });
  if (s.isEve) { await s.say('eve', 'Water. Wet, as advertised.', { expr: 'neutral' }); return; }
  await s.say('adam', 'Wet.', { expr: 'shock' });
  await s.say('adam', 'Wet is a lot.', { expr: 'confused' });
}
export async function river(s: Eden) {
  if (s.isEve) { await s.say('eve', 'The river. It goes somewhere. Everything here goes somewhere.', { expr: 'think' }); return; }
  await s.say('adam', 'Water moving.', { expr: 'think' });
  await s.say('adam', 'Where?', { expr: 'think' });
  await s.say('godoff', 'It splits into four. Pishon, Gihon, Tigris, Euphrates. You will never remember this.');
  await s.say('adam', 'Water.', { expr: 'proud' });
}
export async function log(s: Eden) {
  if (F('eveMade') && !s.isEve) { await s.say('adam', 'Log.', { expr: 'think' }); await s.say('adam', 'My head hurts when I look at log.', { expr: 'confused' }); return; }
  await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? 'A log. Slight dent in one end.' : 'Long rock. Soft rock.', { expr: 'think' });
}
export async function stump(s: Eden) { await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? 'A stump. A chair for one.' : 'Short tree.', { expr: 'think' }); }
export async function boulder(s: Eden) {
  if (s.isEve) { await s.say('eve', 'A big rock. Not The Rock. Adam was very clear about the difference.', { expr: 'neutral' }); return; }
  await s.say('adam', 'Big.', { expr: 'shock' });
  await s.wait(1);
  await s.say('adam', 'Not friend. Just big.', { expr: 'blank' });
}
export async function lionRock(s: Eden) { await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? "The lion's sunning rock. It's warm." : 'Warm. Lion sits here.', { expr: 'think' }); }
export async function flowers(s: Eden) {
  if (s.isEve) { await s.say('eve', 'Flowers. I put one in my hair. You did not notice. Nobody notices.', { expr: 'sad' }); return; }
  s.adam.action = 'crouch';
  await s.say('adam', 'Smell.', { expr: 'happy' });
  await s.wait(0.8);
  await s.say('adam', 'Smells like yellow.', { expr: 'proud' });
  s.adam.action = 'none';
}
export async function deadTree(s: Eden) {
  await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? "A dead tree. In paradise. I'm sure that means nothing." : 'Tree with no hair.', { expr: 'think' });
  if (s.isEve) await s.say('godoff', "It's decorative! It's for the eagle. It's not foreshadowing.");
}
export async function blossom(s: Eden) {
  await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? 'Pink blossoms. Finally, someone around here with taste.' : 'Pink tree!', { expr: 'happy' });
}
export async function reeds(s: Eden) { await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? 'Reeds. You could weave a basket. Someone, some day, will put a baby in one.' : 'Tall grass. Wet grass.', { expr: 'think' }); }
export async function stones(s: Eden) { await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? 'Stepping stones. Convenient. Suspiciously convenient.' : 'Rocks in a line. Rock friends.', { expr: 'happy' }); }
export async function stageDoor(s: Eden) {
  await s.say('narrator', 'A free-standing door in the middle of the garden. A small brass plate reads:\n[g]STAGE DOOR — AUTHORIZED DEITIES ONLY[/g]');
  await s.say(s.isEve ? 'eve' : 'adam', s.isEve ? "It's locked. Of course it's locked." : 'Door.', { expr: 'confused' });
  if (!s.isEve) await s.say('adam', 'Door to nowhere.', { expr: 'think' });
}

// ===================================================================== the leaves
export const LEAVES_NAG = [
  'Adam. Buddy.',
  'You have leaves.',
  'The inventory is not decorative.',
  "I'm going to keep talking until you fix this.",
  'I can see you. I can see both of you.',
  'You. Holding the controller. Press the button.',
  "It's the one that says Inventory. We labelled it and everything.",
  "I made the heavens and the earth in six days and I can't get one man into a leaf.",
  'Is this a bit? Are you doing a bit?',
  'Fine. I will just sit here. In my theater. Watching. A naked man.',
  '...Forever, apparently.',
  'Leaves. Please.',
];

export async function falls(s: Eden) {
  s.sfx('splash', { vol: 0.6 });
  if (s.isEve) { await s.say('eve', 'A waterfall. The river just... throws itself off the edge. Bold.', { expr: 'happy' }); return; }
  const n = G.inc('fallsTimes');
  if (n === 1) {
    await s.say('adam', '[w]Loud water.[/w]', { expr: 'shock' });
    await s.say('adam', 'Water falls.', { expr: 'think' });
    await s.wait(0.8);
    await s.say('adam', 'Waterfall.', { expr: 'proud' });
    await s.say('godoff', "Huh. That's actually what it's called. Well done.");
  } else await s.say('adam', 'Waterfall. I named that.', { expr: 'proud' });
}
export async function willow(s: Eden) {
  if (s.isEve) { await s.say('eve', 'A willow. It looks like it is crying. It is fine. It is just built like that.', { expr: 'sad' }); return; }
  await s.say('adam', 'Sad tree.', { expr: 'sad' });
  s.adam.action = 'hands';
  await s.wait(0.8);
  await s.say('adam', 'It is okay, sad tree.', { expr: 'happy' });
  s.adam.action = 'none';
}
