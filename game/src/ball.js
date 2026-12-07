// The ball: rolling with friction, bouncing off the posts, rising on shots
// with a shadow that shrinks as it climbs, and knowing when it is a goal.

import { CONFIG } from './config.js';
import { PITCH, goalMouth, goalMouthTop, goalMouthBottom, betweenPosts, pitchCentre } from './world.js';

export function createBall() {
  const centre = pitchCentre();
  return {
    x: centre.x,
    y: centre.y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: CONFIG.ballRadius,
    carrier: null, // the Player dribbling it, or null when loose
    passTarget: null, // the Player a pass is travelling to, or null
    shotBy: null, // 'home' | 'away' when the last kick was a shot
    lastTouch: null, // 'home' | 'away'
    hitPost: false, // set for one frame when the ball pings off a post
    trail: [], // recent {x, y} points, for the motion trail
  };
}

export function resetBallToCentre(ball) {
  const centre = pitchCentre();
  ball.x = centre.x;
  ball.y = centre.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.carrier = null;
  ball.passTarget = null;
  ball.shotBy = null;
  ball.lastTouch = null;
  ball.hitPost = false;
  ball.trail.length = 0;
}

// Kick the ball in a direction. `lift` gives it height for the shot arc.
export function kickBall(ball, vx, vy, lift, kickerTeam) {
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = lift || 0;
  ball.carrier = null;
  ball.lastTouch = kickerTeam;
  ball.shotBy = lift > 0 ? kickerTeam : null;
}

// Step the ball one frame. Returns 'goal-home', 'goal-away', 'out' or null.
export function updateBall(ball, dt) {
  if (ball.carrier) {
    // Dribbled: the ball rides just ahead of its carrier's feet.
    ball.x = ball.carrier.x + ball.carrier.facingX * 16;
    ball.y = ball.carrier.y + ball.carrier.facingY * 16;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    pushTrail(ball);
    // A carrier who walks the ball over the line between the posts scores.
    if (ball.x - ball.radius <= PITCH.left && betweenPosts(ball, 'away')) return 'goal-away';
    if (ball.x + ball.radius >= PITCH.right && betweenPosts(ball, 'home')) return 'goal-home';
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= CONFIG.gravityPerSecond * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Friction slows the roll; a slow ball stops dead.
  const damp = Math.max(0, 1 - CONFIG.ballFrictionPerSecond * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < CONFIG.ballStopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  pushTrail(ball);
  bounceOffPosts(ball);

  // Goal: the ball fully crosses a goal line between the posts, under the bar.
  if (ball.x - ball.radius <= PITCH.left && ball.z < CONFIG.crossbarHeight) {
    if (betweenPosts(ball, 'away')) return 'goal-away';
  }
  if (ball.x + ball.radius >= PITCH.right && ball.z < CONFIG.crossbarHeight) {
    if (betweenPosts(ball, 'home')) return 'goal-home';
  }
  if (
    ball.y < PITCH.top - 4 ||
    ball.y > PITCH.bottom + 4 ||
    ball.x < PITCH.left - 4 ||
    ball.x > PITCH.right + 4
  ) {
    return 'out';
  }
  return null;
}

// The posts are hard little circles; a shot that clips one bounces away.
export function bounceOffPosts(ball) {
  const posts = [];
  for (const team of ['home', 'away']) {
    const mouth = goalMouth(team);
    posts.push({ x: mouth.x, y: goalMouthTop(team) });
    posts.push({ x: mouth.x, y: goalMouthBottom(team) });
  }
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const minDist = ball.radius + CONFIG.goalPostRadius;
    if (dist > 0 && dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.82;
        ball.vy *= 0.82;
        ball.hitPost = true;
      }
      ball.x = post.x + nx * minDist;
      ball.y = post.y + ny * minDist;
    }
  }
}

function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 9) ball.trail.shift();
}

// How big the ball's shadow is: it shrinks as the ball climbs.
export function shadowRadius(ball) {
  const shrink = Math.max(0.45, 1 - ball.z / 220);
  return ball.radius * shrink;
}
