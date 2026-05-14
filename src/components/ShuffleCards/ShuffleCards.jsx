import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./ShuffleCards.module.css";

gsap.registerPlugin(ScrollTrigger);

const Z_STEP = 34;
/** Vertical offset of deck layers, matches initialFanStack */
const PEEK_UP = 13;
/** Card height, as defined in CSS .card */
const CARD_H = 250;

/** Step fraction: right-edge breakaway */
const FLY_LIFT_FRAC = 0.28;
/** Step fraction: ascent to a peak slightly above the deck */
const FLY_ASCENT_FRAC = 0.34;
/** Step fraction: downward “back” motion and fade-out (remaining portion up to 1) */
const FLY_DESCENT_FRAC = 1 - FLY_LIFT_FRAC - FLY_ASCENT_FRAC;

/** Extra space above the visual height of the deck up to the peak */
const FLY_PEAK_MARGIN = 130;
/** Extra multiplier — raises the peak slightly above the calculated silhouette */
const FLY_PEAK_EXTRA = 1.06;
/** How far the card drops after the peak (+y = downward) */
const FLY_DROP_Y = 220;
/** Opacity stays at 1 until this portion of the descent — the downward motion from the peak remains visible */
const FLY_DESCENT_VISIBLE_FRAC = 0.44;
/** Portion of the downward fade-out at the end of the trajectory (runs in parallel with the remaining movement) */
const FLY_DESCENT_FADE_FRAC = 0.38;

/** Rotation during the breakaway phase (°): negative rotateZ for the right stack (top-right corner); positive for the mirrored version (top-left corner) */
const FLY_LIFT_ROTATE = -22;
/** Slight y-offset together with the tilt before the main fly-out */
const FLY_LIFT_Y = -36;
/** Tilt of lower layers (°): the sign determines which top corner is facing outward */
const DECK_TILT = 3.2;

function stackSlot(depth, mirror) {
  const sign = mirror ? 1 : -1;
  return {
    x: 0,
    y: -depth * 14,
    z: -depth * Z_STEP,
    rotateZ: depth === 0 ? 0 : sign * depth * DECK_TILT,
    rotateY: 0,
    scale: Math.max(0.86, 1 - depth * 0.028),
  };
}

/** Initial state: top card is straight; cards underneath form a fan of right (mirror=false) or left (mirror=true) top corners */
function initialFanStack(i, mirror) {
  const sign = mirror ? 1 : -1;
  if (i === 0) {
    return {
      x: 0,
      y: 0,
      z: 0,
      rotateZ: 0,
      rotateY: 0,
      scale: 1,
    };
  }
  return {
    x: 0,
    y: -i * PEEK_UP,
    z: -i * Z_STEP,
    rotateZ: sign * i * DECK_TILT,
    rotateY: 0,
    scale: Math.max(0.88, 1 - i * 0.026),
  };
}

const cards = [
  {
    id: 1,
    badge: "Creative Chaos",
    title: "Every video eats a day",
    text: "You open five tabs to make one cut. Docs, ElevenLabs, Midjourney, Premiere, CapCut. Switching tabs is the job now. ",
  },
  {
    id: 2,
    badge: "Design",
    title: "Design is a journey",
    text: "Good design is not about what you can fit into the space. It’s about what you can take out. ",
  },
  {
    id: 3,
    badge: "Development",
    title: "Development is a journey",
    text: "The best way to predict the future is to invent it. ",
  },
];

const cards2 = [
  {
    id: 1,
    badge: "Business",
    title: "Business is a journey",
    text: "Business is the art of making money. ",
  },
  {
    id: 2,
    badge: "Marketing",
    title: "Marketing is a journey",
    text: "Marketing is the art of getting people to buy your product. ",
  },
  {
    id: 3,
    badge: "Analytics",
    title: "Analytics is a journey",
    text: "Analytics is the art of understanding your data. ",
  },
];

export default function ShuffleCards() {
  const boardRef = useRef(null);
  const cardRefs = useRef([]);
  const cardRefs2 = useRef([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    const els = cardRefs.current.filter(Boolean);
    const els2 = cardRefs2.current.filter(Boolean);
    const n = els.length;
    const n2 = els2.length;
    const deckCount = Math.max(n, n2);
    const steps = Math.max(1, deckCount - 1);

    const ctx = gsap.context(() => {
      const seg = 1 / steps;

      const initDeck = (list, mirror) => {
        list.forEach((el, i) => {
          const s = initialFanStack(i, mirror);
          gsap.set(el, {
            xPercent: -50,
            yPercent: -50,
            x: s.x,
            y: s.y,
            z: s.z,
            rotateZ: s.rotateZ,
            rotateY: s.rotateY,
            scale: s.scale,
            opacity: 1,
            zIndex: 1000 - i,
          });
        });
      };

      initDeck(els, false);
      initDeck(els2, true);

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: board,
          start: "top top",
          end: `+=${deckCount * 500}`,
          pin: true,
          scrub: 0.6,
          onUpdate(self) {
            const next = Math.min(
              steps,
              Math.floor(self.progress * steps + 0.5),
            );
            setActiveIndex((prev) => (prev === next ? prev : next));
          },
        },
      });

      const flyAwayCard = (list, count, r, mirror) => {
        const el = list[r];
        if (!el) return;

        const liftRotate = mirror ? -FLY_LIFT_ROTATE : FLY_LIFT_ROTATE;
        const descentRotate = mirror ? -6 : 6;

        const t0 = r * seg;
        const tLiftEnd = t0 + seg * FLY_LIFT_FRAC;
        const tPeakEnd = tLiftEnd + seg * FLY_ASCENT_FRAC;
        const deckSpanY = (count - 1) * PEEK_UP + CARD_H * 0.46;
        const flyPeakY = -(deckSpanY + FLY_PEAK_MARGIN) * FLY_PEAK_EXTRA;

        tl.to(
          el,
          {
            xPercent: -50,
            yPercent: -50,
            rotateZ: liftRotate,
            y: FLY_LIFT_Y,
            z: 44,
            ease: "power2.out",
            duration: seg * FLY_LIFT_FRAC,
          },
          t0,
        );

        tl.to(
          el,
          {
            xPercent: -50,
            yPercent: -50,
            y: flyPeakY,
            z: 88,
            rotateZ: 0,
            ease: "power2.out",
            duration: seg * FLY_ASCENT_FRAC,
          },
          tLiftEnd,
        );

        const tDesc = seg * FLY_DESCENT_FRAC;

        tl.to(
          el,
          {
            xPercent: -50,
            yPercent: -50,
            y: FLY_DROP_Y,
            z: -20,
            rotateZ: descentRotate,
            scale: 0.82,
            ease: "power2.in",
            duration: tDesc,
          },
          tPeakEnd,
        );

        tl.to(
          el,
          {
            opacity: 0,
            ease: "power2.in",
            duration: tDesc * FLY_DESCENT_FADE_FRAC,
          },
          tPeakEnd + tDesc * FLY_DESCENT_VISIBLE_FRAC,
        );
      };

      const restackDeck = (list, count, r, mirror) => {
        for (let i = r + 1; i < count; i++) {
          const el = list[i];
          if (!el) continue;
          const depth = i - r - 1;
          const s = stackSlot(depth, mirror);
          const t0 = r * seg;
          tl.to(
            el,
            {
              xPercent: -50,
              yPercent: -50,
              x: s.x,
              y: s.y,
              z: s.z,
              rotateZ: s.rotateZ,
              rotateY: s.rotateY,
              scale: s.scale,
              zIndex: 1000 - depth,
              ease: "none",
              duration: seg,
            },
            t0,
          );
        }
      };

      for (let r = 0; r < steps; r++) {
        flyAwayCard(els, n, r, false);
        flyAwayCard(els2, n2, r, true);
        restackDeck(els, n, r, false);
        restackDeck(els2, n2, r, true);
      }
    }, board);

    return () => ctx.revert();
  }, []);

  return (
    <div className={styles.root}>
      <div className={styles.spacer}>Scroll Down</div>

      <div ref={boardRef} className={styles.pinWrap}>
        <section className={styles.board}>
          <div className={styles.deck}>
            {cards.map((card, i) => (
              <div
                key={card.id}
                ref={(el) => (cardRefs.current[i] = el)}
                className={`${styles.card}${
                  i === Math.min(activeIndex, Math.max(0, cards.length - 1))
                    ? ` ${styles.active}`
                    : ""
                }`}
              >
                <div className={styles.badge}>{card.badge}</div>

                <div className={styles.cardContent}>
                  <span className={styles.title}>{card.title}</span>
                  <span className={styles.text}>{card.text}</span>
                </div>
              </div>
            ))}
          </div>

          <video
            className={styles.video}
            src={"./animation.mp4"}
            autoPlay
            muted
            loop
          />

          <div className={styles.deck}>
            {cards2.map((card, i) => (
              <div
                key={`stack2-${card.id}`}
                ref={(el) => (cardRefs2.current[i] = el)}
                className={`${styles.card}${
                  i === Math.min(activeIndex, Math.max(0, cards2.length - 1))
                    ? ` ${styles.active}`
                    : ""
                }`}
              >
                {" "}
                <div className={styles.topItem}></div>
                <div className={styles.badgeLeftCard}>{card.badge}</div>
                <div className={styles.cardContent}>
                  <span className={styles.title}>{card.title}</span>
                  <span className={styles.text}>{card.text}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className={styles.spacer}>End</div>
    </div>
  );
}
