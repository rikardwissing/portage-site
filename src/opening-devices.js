// The product shot and the draggable glass share the same camera. A sideways
// gesture turns only the device it started on. The browser owns vertical pans.
function mountOpeningDevices(panel) {
  const hint = panel.querySelector(".device-hint");
  const devices = [...panel.querySelectorAll(".opening-product")].map((host) => {
    const tablet = host.classList.contains("product-ipad");
    return { host, tablet, size: tablet ? tabletSize : phoneSize,
      body: host.querySelector(".opening-body"), phase: tablet ? -1.1 : .24,
      canvas: host.querySelector("canvas"), front: host.querySelector(".opening-front"),
      yaw: 0, pitch: 0, velocity: 0, settleAt: 0, drag: null };
  });
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let frame = 0, previous = 0, inView = false, dirty = true;
  let aimX = 0, aimY = 0, x = 0, y = 0;
  const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
  function visible() {
    return panel.isConnected && inView && !document.hidden &&
      (!document.documentElement.classList.contains("motion") || panel.hasAttribute("data-in-view"));
  }
  function queue() { if (!frame && visible()) frame = requestAnimationFrame(paint); }
  function invalidate() { dirty = true; queue(); }
  function describe(device) {
    const degrees = Math.round(wrap(device.yaw) * 180 / Math.PI);
    device.host.setAttribute("aria-valuenow", degrees);
    device.host.setAttribute("aria-valuetext", Math.abs(degrees) < 9 ? "Front" :
      Math.abs(degrees) > 160 ? "Back" : Math.abs(degrees) + " degrees " + (degrees < 0 ? "left" : "right"));
  }
  function paint(now) {
    frame = 0;
    if (!visible()) return;
    const manipulating = devices.some((device) => device.drag || device.velocity || device.settleAt);
    if (!dirty && !manipulating && motion.matches && now - previous < 32) { queue(); return; }
    const dt = previous ? Math.min(.09, (now - previous) / 1000) : 0;
    previous = now;
    if (!devices.some((device) => device.drag)) {
      x += (aimX - x) * (1 - Math.exp(-dt * 3));
      y += (aimY - y) * (1 - Math.exp(-dt * 3));
    }
    for (const device of devices) {
      const { host, tablet, size, canvas, front } = device;
      if (!device.tried) {
        device.tried = true;
        device.renderer = makePhoneRenderer(canvas, invalidate, tablet ? "tablet" : "opening");
      }
      if (dirty || !device.unit) {
        const width = host.clientWidth;
        if (!width) continue;
        device.unit = width / size.width;
        device.renderer?.resize(canvas.clientWidth, canvas.clientHeight, device.unit);
      }
      // Move the glass and metal together. The stationary host owns the gesture
      // and the travelling light's anchor. Holding a device pins its orbit.
      if (motion.matches && !device.drag) device.phase += dt * (tablet ? .91 : 1.04);
      const idle = phoneIdleMotion(device.phase);
      const shift = motion.matches ? clamp(device.unit * .65, .67, 1.3) : 0;
      const rotation = motion.matches ? (tablet ? 2.55 : 3.25) : 0;
      device.body.style.transform = motion.matches
        ? `translate3d(${(idle.x * shift).toFixed(2)}px,${((idle.y - 1) * shift).toFixed(2)}px,0)` : "";
      if (!device.drag && motion.matches) {
        const friction = Math.exp(-4.4 * dt);
        device.yaw += device.velocity * (1 - friction) / 4.4;
        device.velocity *= friction;
        if (Math.abs(device.velocity) < .02) device.velocity = 0;
        if (device.settleAt && now >= device.settleAt) {
          device.yaw = wrap(device.yaw) * Math.exp(-3.8 * dt);
          device.pitch *= Math.exp(-3.8 * dt);
          if (Math.abs(device.yaw) + Math.abs(device.pitch) < .004) {
            device.yaw = device.pitch = device.settleAt = 0;
            describe(device);
          }
        }
      }
      const yaw = (tablet ? -.13 : -.16) + device.yaw + idle.yaw * rotation + (motion.matches ? x * .031 : 0);
      const pitch = .025 + device.pitch + idle.pitch * rotation - (motion.matches ? y * .022 : 0);
      const m = phoneMatrix(turnPhone(turnPhone(phoneFront, 0, yaw, 0), pitch, 0, idle.roll * rotation * .78));
      front.style.transform = glassProjection(m, device.unit) + " translateZ(" + size.screenZ * device.unit + "px)";
      if (!tablet) lightPhoneGlass(front, m);
      if (!device.renderer) continue;
      device.renderer.draw(m, 0, 0);
      const rear = m[8] <= size.screenZ / phoneSize.eye;
      if (front.hidden !== rear) front.hidden = rear;
      if (!host.hasAttribute("data-metal")) {
        host.setAttribute("data-metal", "");
        host.tabIndex = 0;
        host.setAttribute("role", "slider");
        host.setAttribute("aria-label", tablet ? "Turn the iPad showing Portage playback" : "Turn the iPhone showing Portage Home");
        host.setAttribute("aria-valuemin", "-180");
        host.setAttribute("aria-valuemax", "180");
        describe(device);
        hint.hidden = false;
      }
    }
    dirty = false;
    if (motion.matches) queue();
  }
  for (const device of devices) {
    const { host } = device;
    host.addEventListener("pointerdown", (event) => {
      if (!device.renderer || !event.isPrimary || event.button !== 0) return;
      device.velocity = device.settleAt = 0;
      device.drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
        lastX: event.clientX, lastTime: event.timeStamp, yaw: device.yaw, pitch: device.pitch, turning: false };
      host.setPointerCapture(event.pointerId);
    });
    host.addEventListener("pointermove", (event) => {
      const drag = device.drag;
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.turning) {
        if (Math.abs(dx) < 5 || (event.pointerType === "touch" && Math.abs(dx) < Math.abs(dy) * 1.1)) return;
        drag.turning = true;
        host.dataset.dragging = "";
        hint.hidden = true;
      }
      const scale = 4.2 / host.clientWidth;
      device.yaw = drag.yaw + dx * scale;
      device.pitch = clamp(drag.pitch - dy * scale * .55, -.45, .45);
      const delta = event.timeStamp - drag.lastTime;
      if (delta > 0) device.velocity = clamp((event.clientX - drag.lastX) * scale * 1000 / Math.max(delta, 8), -9, 9);
      drag.lastX = event.clientX;
      drag.lastTime = event.timeStamp;
      queue();
    });
    function release(event) {
      const drag = device.drag;
      if (drag?.id !== event.pointerId) return;
      const tap = !drag.turning && event.type === "pointerup";
      if (tap || !motion.matches || event.type !== "pointerup" || event.timeStamp - drag.lastTime > 85) device.velocity = 0;
      device.settleAt = motion.matches ? performance.now() + (tap ? 0 : 1850) : 0;
      if (tap && !motion.matches) device.yaw = device.pitch = 0;
      device.drag = null;
      delete host.dataset.dragging;
      describe(device); queue();
    }
    host.addEventListener("pointerup", release);
    host.addEventListener("pointercancel", release);
    host.addEventListener("lostpointercapture", release);
    host.addEventListener("keydown", (event) => {
      if (!["ArrowLeft","ArrowRight","Home"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      device.velocity = device.settleAt = 0;
      device.yaw = event.key === "Home" ? 0 : wrap(device.yaw + (event.key === "ArrowRight" ? 1 : -1) * Math.PI / 6);
      device.pitch = 0;
      hint.hidden = true; describe(device); queue();
    });
    device.canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault(); device.renderer = null;
      device.drag = null; device.yaw = device.pitch = device.velocity = device.settleAt = 0;
      delete host.dataset.dragging;
      for (const attr of ["data-metal","tabindex","role","aria-label","aria-valuemin","aria-valuemax","aria-valuenow","aria-valuetext"]) host.removeAttribute(attr);
      device.front.style.removeProperty("transform"); device.front.hidden = false;
      hint.hidden = !devices.some((item) => item.renderer);
    });
    device.canvas.addEventListener("webglcontextrestored", () => { device.tried = false; invalidate(); });
  }
  panel.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !motion.matches || devices.some((d) => d.drag)) return;
    aimX = 2 * event.clientX / innerWidth - 1;
    aimY = 2 * event.clientY / innerHeight - 1;
  }, { passive: true });
  panel.addEventListener("pointerleave", () => { aimX = aimY = 0; });
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; queue(); }).observe(panel);
  const resize = new ResizeObserver(invalidate);
  devices.forEach(({ host }) => resize.observe(host));
  new MutationObserver(queue).observe(panel, { attributes: true, attributeFilter: ["data-in-view"] });
  motion.addEventListener("change", invalidate);
  window.addEventListener("pageshow", invalidate);
  document.addEventListener("visibilitychange", queue);
}
