const cardSize = { width: 72, screenZ: .72, eye: 490 };
const cardFront = [0, 0, 0, 1];

// Compose a screen-space turn with the current orientation.
function turnCard(q, x, y, z) {
  const angle = Math.hypot(x, y, z);
  if (!angle) return q;
  const scale = Math.sin(angle / 2) / angle,
    c = Math.cos(angle / 2);
  x *= scale;
  y *= scale;
  z *= scale;
  const [a, b, d, w] = q;
  return [
    c * a + w * x + y * d - z * b,
    c * b + w * y + z * a - x * d,
    c * d + w * z + x * b - y * a,
    c * w - x * a - y * b - z * d,
  ];
}

function alignCard(q, goal, step) {
  const dot = q.reduce((sum, v, i) => sum + v * goal[i], 0);
  if (Math.abs(dot) > 0.999997 || step >= 1) return goal;
  const angle = Math.acos(Math.min(1, Math.abs(dot)));
  const scale = Math.sin(angle);
  const a = Math.sin((1 - step) * angle) / scale;
  const b = (Math.sign(dot || 1) * Math.sin(step * angle)) / scale;
  return q.map((v, i) => a * v + b * goal[i]);
}

function cardMatrix([x, y, z, w]) {
  return new Float32Array([
    1 - 2 * (y * y + z * z),
    2 * (x * y + w * z),
    2 * (x * z - w * y),
    2 * (x * y - w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z + w * x),
    2 * (x * z + w * y),
    2 * (y * z - w * x),
    1 - 2 * (x * x + y * y),
  ]);
}

// Reflect Y so the HTML glass and the millimetre mesh share a projection.
function cardProjection(m, unit) {
  const css = [m[0], -m[1], m[2], 0, -m[3], m[4], -m[5], 0,
    m[6], -m[7], m[8], 0, 0, 0, 0, 1];
  return "perspective(" + cardSize.eye * unit + "px) matrix3d(" + css.join(",") + ")";
}

// The handsets share a resting orbit. Each axis has its own period, so the
// reflection turns across the glass without tracing the same small circle.
function cardIdleMotion(t) {
  return {
    x: .89 * Math.sin(.64 * t) + .31 * Math.sin(1.06 * t),
    y: -1.42 * Math.sin(.89 * t) - .50 * Math.sin(.36 * t),
    pitch: .034 * Math.sin(.76 * t),
    yaw: .057 * Math.sin(.59 * t) + .022 * Math.sin(.94 * t),
    roll: .011 * Math.sin(.53 * t),
  };
}
function mountDemoCard(dock) {
  const handset = dock.querySelector(".phone-demo");
  const plane = handset.querySelector(".phone-orbit");
  const finish = dock.closest("[data-panel]");
  const shadow = dock.querySelector(".phone-shadow");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let inViewport = false,
    frame = 0,
    last,
    phase = 0;
  let unit = 0,
    geometryDirty = true;
  const grip = handset.querySelector(".phone-grip");
  let drag,
    target,
    pose = cardFront,
    speed = [0, 0, 0],
    returnIn = 0;
  let px = 0,
    py = 0,
    vx = 0,
    vy = 0,
    hover = 1,
    wide = 0;
  let span = 0,
    wideTarget = 0,
    keyed = false;

  function describe(q) {
    const m = cardMatrix(q);
    const degrees = Math.round((Math.atan2(m[6], m[8]) * 180) / Math.PI);
    dock.setAttribute("aria-valuenow", degrees);
    dock.setAttribute(
      "aria-valuetext",
      m[8] > 0.94
        ? "Front"
        : m[8] < -0.94
          ? "Back"
          : Math.abs(degrees) + " degrees " + (degrees < 0 ? "left" : "right"),
    );
  }
  function visible() {
    return (
      dock.isConnected && inViewport &&
      !document.hidden &&
      (!document.documentElement.classList.contains("motion") ||
        finish.hasAttribute("data-in-view"))
    );
  }
  function request() {
    if (!frame && visible()) frame = requestAnimationFrame(paint);
  }
  function viewChanged() {
    if (visible()) request();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      last = undefined;
    }
  }
  // Join the two printed faces along the rounded perimeter.
  function drawCardEdges() {
    const rim = handset.querySelector(".case-edge");
    if (!(unit > 0)) return;
    const depth = cardSize.screenZ * 2 * unit,
      radius = 2.3 * unit;
    const w = handset.clientWidth,
      h = handset.clientHeight;
    const vertices = [];
    for (const [cx, cy, a] of [
      [w - radius, radius, -90],
      [w - radius, h - radius, 0],
      [radius, h - radius, 90],
      [radius, radius, 180],
    ]) {
      for (let i = 0; i <= 8; i++) {
        const angle = ((a + (i * 90) / 8) * Math.PI) / 180;
        vertices.push([
          cx + radius * Math.cos(angle),
          cy + radius * Math.sin(angle),
        ]);
      }
    }
    const wall = document.createDocumentFragment();
    vertices.forEach(([x, y], i) => {
      const [endX, endY] = vertices[(i + 1) % vertices.length],
        dx = endX - x,
        dy = endY - y;
      const angle = Math.atan2(dy, dx);
      const strip = document.createElement("i");
      const light = Math.round(67 + 39 * Math.cos(angle - 0.59));
      Object.assign(strip.style, {
        left: (x + endX) / 2 + "px",
        top: (y + endY) / 2 + "px",
        width: Math.hypot(dx, dy) + 0.9 + "px",
        height: depth + 0.6 + "px",
        backgroundColor:
          "rgb(" + light + " " + (light + 3) + " " + (light + 8) + ")",
        transform:
          "translate(-50%,-50%) rotateZ(" + angle + "rad) rotateX(90deg)",
      });
      wall.append(strip);
    });
    rim.replaceChildren(wall);
  }
  function paint(now) {
    frame = 0;
    if (!visible()) {
      last = undefined;
      return;
    }
    if (geometryDirty) {
      unit = handset.clientWidth / cardSize.width;
      if (!unit) return;
      const layoutWidth = finish.querySelector(".finish-layout").clientWidth;
      span = innerWidth <= 760 ? layoutWidth : layoutWidth * .5;
      drawCardEdges();
      geometryDirty = false;
    }
    const free = motion.matches;
    const spinning = Math.hypot(...speed);
    const wideGoal = wideTarget;
    const responding =
      !!drag ||
      !!target ||
      spinning > 0 ||
      returnIn > 0 ||
      Math.abs(wide - wideGoal) > 0.001 ||
      Math.abs(px) + Math.abs(py) + Math.abs(vx) + Math.abs(vy) > 0.01;
    if (!responding && last !== undefined && now - last < 31) {
      request();
      return;
    }
    const dt = last === undefined ? 0 : Math.min(0.055, (now - last) / 1000);
    last = now;
    if (!drag) {
      if (!free) {
        speed = [0, 0, 0];
        vx = vy = px = py = 0;
        returnIn = 0;
      } else if (spinning > 0) {
        const friction = Math.exp(-1.64 * dt);
        const travel = (1 - friction) / 1.64;
        pose = turnCard(pose, ...speed.map((v) => v * travel));
        speed =
          spinning * friction < 0.2
            ? [0, 0, 0]
            : speed.map((v) => v * friction);
      } else if (returnIn > 0) {
        returnIn = Math.max(0, returnIn - dt);
        if (!returnIn) target = cardFront;
      }
      if (target) {
        pose = alignCard(pose, target, free ? 1 - Math.exp(-4.75 * dt) : 1);
        if (pose === target) {
          target = null;
          describe(pose);
        }
      }
      // Exact critically damped translation keeps a fast throw inside its light.
      const spring = 6.7,
        decay = Math.exp(-spring * dt);
      const ax = vx + spring * px,
        ay = vy + spring * py;
      vx = (vx - spring * ax * dt) * decay;
      vy = (vy - spring * ay * dt) * decay;
      px = (px + ax * dt) * decay;
      py = (py + ay * dt) * decay;
    }
    const canDrift =
      free && !drag && !keyed && !spinning && !returnIn && !target;
    hover += ((canDrift ? 1 : 0) - hover) * (free ? 1 - Math.exp(-6 * dt) : 1);
    wide += (wideGoal - wide) * (free ? 1 - Math.exp(-4.2 * dt) : 1);
    if (Math.abs(wideGoal - wide) < 0.0008) wide = wideGoal;
    if (free) phase += dt;
    const idle = cardIdleMotion(phase);
    const dx = (px + idle.x * hover) * unit;
    const landscapeLift = innerWidth <= 760 ? wide * 7 * unit : 0;
    const dy = (py + idle.y * hover) * unit - landscapeLift;
    const resting = turnCard(cardFront, idle.pitch * hover, idle.yaw * hover,
      (wide * Math.PI) / 2 + idle.roll * hover);
    // Hand turns are in the visitor's coordinate system, including in landscape.
    const [rx, ry, rz, rw] = resting;
    const [x, y, z, w] = pose;
    const m = cardMatrix([
      w * rx + x * rw + y * rz - z * ry,
      w * ry + y * rw + z * rx - x * rz,
      w * rz + z * rw + x * ry - y * rx,
      w * rw - x * rx - y * ry - z * rz,
    ]);
    const projectedWidth =
      (Math.abs(m[0]) * 72 + Math.abs(m[3]) * 148 + Math.abs(m[6]) * (cardSize.screenZ * 2)) * unit;
    const projectedHeight =
      (Math.abs(m[1]) * 72 + Math.abs(m[4]) * 148 + Math.abs(m[7]) * (cardSize.screenZ * 2)) * unit;
    const fit = Math.min(
      1,
      (span - 2 * Math.abs(dx) - 8) / Math.max(projectedWidth, 1),
    );
    handset.style.transform =
      "translate3d(" +
      dx.toFixed(2) +
      "px," +
      dy.toFixed(2) +
      "px,0) scale(" +
      fit.toFixed(4) +
      ")";
    grip.style.transform =
      "translate(-50%,-50%) scale(" +
      Math.max(0.26, projectedWidth / (unit * 72)).toFixed(4) +
      "," +
      Math.max(0.13, projectedHeight / (unit * 148)).toFixed(4) +
      ")";
    plane.style.transform = cardProjection(m, unit);
    plane.style.setProperty(
      "--screen-z",
      (cardSize.screenZ * unit).toFixed(3) + "px",
    );
    dock.style.setProperty(
      "--label-light",
      String(Math.max(0, Math.min(1, (m[8] - 0.42) * 2.2))),
    );
    const clearance = unit * 74 - (projectedHeight * fit) / 2;
    shadow.style.transform =
      "translate(" +
      (0.45 * dx).toFixed(2) +
      "px," +
      (-clearance + 0.2 * dy).toFixed(2) +
      "px) scaleX(" +
      Math.max(
        0.45,
        Math.min(1.7, (projectedWidth * fit) / (72 * unit)),
      ).toFixed(3) +
      ")";
    shadow.style.opacity = String(
      Math.max(0.18, Math.min(0.78, 0.54 + dy / (unit * 70))),
    );
    dock.style.setProperty(
      "--caption-rise",
      (
        -landscapeLift -
        wide * (74 * unit - 36 * unit * Math.min(1, (span - 8) / (148 * unit)))
      ).toFixed(2) + "px",
    );
    if (free || target || Math.abs(wideGoal - wide) > 0.001) request();
    else last = undefined;
  }
  new ResizeObserver(() => {
    geometryDirty = true;
    request();
  }).observe(handset);
  new IntersectionObserver(([entry]) => {
    inViewport = entry.isIntersecting;
    viewChanged();
  }).observe(dock);
  const watchView = new MutationObserver(viewChanged);
  watchView.observe(finish, {
    attributes: true,
    attributeFilter: ["data-in-view"],
  });
  watchView.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  document.addEventListener("visibilitychange", viewChanged);
  motion.addEventListener("change", viewChanged);
  dock.tabIndex = 0;
  dock.setAttribute("role", "slider");
  for (const [name, value] of Object.entries({
    label: "Turn the Portage demo card",
    describedby: "rotation-help",
    valuemin: "-180",
    valuemax: "180",
  }))
    dock.setAttribute("aria-" + name, value);
  describe(pose);
  function stopSpin() {
    speed = [0, 0, 0];
    target = null;
    returnIn = 0;
    keyed = false;
  }
  grip.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || !unit) return;
    stopSpin();
    const box = grip.getBoundingClientRect();
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      t: event.timeStamp,
      lastMove: 0,
      mx: px,
      my: py,
      u: clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1),
      v: clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1),
      history: [],
    };
    vx = vy = 0;
    grip.setPointerCapture(event.pointerId);
    dock.dataset.dragging = "";
    event.preventDefault();
    request();
  });
  function sample(event) {
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    if (!dx && !dy) return;
    const k = 3.55 / (72 * unit);
    const turn = [
      -dy * k * 0.93,
      dx * k,
      (drag.v * dx - drag.u * dy) * k * 0.5,
    ];
    pose = turnCard(pose, ...turn);
    const timestamp = event.timeStamp;
    drag.history.push({
      from: Math.max(drag.t, timestamp - 80),
      to: timestamp,
      turn,
      dx,
      dy,
    });
    drag.history = drag.history.filter((s) => timestamp - s.to < 85);
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.t = timestamp;
    drag.lastMove = timestamp;
    drag.mx += (dx / unit) * 0.38;
    drag.my += (dy / unit) * 0.32;
    px = 16 * Math.tanh(drag.mx / 16);
    py = 9 * Math.tanh(drag.my / 9);
  }
  grip.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    for (const point of event.getCoalescedEvents?.() || []) sample(point);
    sample(event);
    request();
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.type === "pointerup") sample(event);
    if (
      motion.matches &&
      event.type === "pointerup" &&
      event.timeStamp - drag.lastMove < 95 &&
      drag.history.length
    ) {
      const dt = Math.max(
        0.023,
        (event.timeStamp - drag.history[0].from) / 1000,
      );
      const turns = [0, 0, 0];
      let sx = 0,
        sy = 0;
      for (const step of drag.history) {
        for (let i = 0; i < 3; i++) turns[i] += step.turn[i];
        sx += step.dx;
        sy += step.dy;
      }
      const rate = Math.hypot(...turns) / dt;
      if (rate > 0.6)
        speed = turns.map((v) => (v / dt) * Math.min(1, 21 / rate));
      vx = clamp((sx / unit / dt) * 0.32, -81, 81);
      vy = clamp((sy / unit / dt) * 0.27, -48, 48);
    }
    returnIn = motion.matches ? (Math.hypot(...speed) > 0.6 ? 0.76 : 2.4) : 0;
    drag = null;
    delete dock.dataset.dragging;
    describe(pose);
    request();
  }
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    grip.addEventListener(event, release);
  dock.addEventListener("dragstart", (e) => e.preventDefault());
  dock.addEventListener("keydown", (event) => {
    const step = Math.PI / 9;
    const turns = {
      ArrowLeft: [0, -step, 0],
      ArrowRight: [0, step, 0],
      ArrowUp: [step, 0, 0],
      ArrowDown: [-step, 0, 0],
    };
    if (!(event.key in turns) && event.key !== "Home" && event.key !== "Escape")
      return;
    event.preventDefault();
    const previous = target || pose;
    stopSpin();
    keyed = true;
    target = turns[event.key]
      ? turnCard(previous, ...turns[event.key])
      : cardFront;
    describe(target);
    request();
  });
  dock.addEventListener("blur", () => {
    if (keyed) {
      keyed = false;
      target = cardFront;
      request();
    }
  });
  return {
    landscape(value) {
      wideTarget = value ? 1 : 0;
      request();
    },
    reset() {
      if (drag && grip.hasPointerCapture(drag.id))
        grip.releasePointerCapture(drag.id);
      drag = null;
      delete dock.dataset.dragging;
      stopSpin();
      pose = cardFront;
      wide = wideTarget = px = py = vx = vy = 0;
      describe(pose);
      request();
    },
  };
}
