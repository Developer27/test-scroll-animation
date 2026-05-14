import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./ShuffleCards.module.css";

gsap.registerPlugin(ScrollTrigger);

const Z_STEP = 34;
// Vertical offset of deck layers, matches initialFanStack
const PEEK_UP = 13;
const CARD_H = 250;

// Step fraction: right-edge breakaway
const CARD_LIFT_FRAC = 0.28;
// Step fraction: ascent to a peak slightly above the deck
const CARD_ASCENT_FRAC = 0.34;
// Step fraction: downward “back” motion and fade-out (remaining portion up to 1)
const CARD_DESCENT_FRAC = 1 - CARD_LIFT_FRAC - CARD_ASCENT_FRAC;

// Extra space above the visual height of the deck up to the peak
const CARD_PEAK_MARGIN = 130;
// Extra multiplier — raises the peak slightly above the calculated silhouette
const CARD_PEAK_EXTRA = 1.06;
// How far the card drops after the peak (+y = downward)
const CARD_DROP_Y = 220;
// Opacity stays at 1 until this portion of the descent — the downward motion from the peak remains visible
const CARD_DESCENT_VISIBLE_FRAC = 0.44;
// Portion of the downward fade-out at the end of the trajectory (runs in parallel with the remaining movement)
const CARD_DESCENT_FADE_FRAC = 0.38;

// Rotation during the breakaway phase (°): negative rotateZ for the right stack (top-right corner); positive for the mirrored version (top-left corner)
const CARD_LIFT_ROTATE = -22;
// Slight y-offset together with the tilt before the main fly-out
const CARD_LIFT_Y = -36;
// Tilt of lower layers (°): the sign determines which top corner is facing outward
const DECK_TILT = 3.2;

function stackSlot(depth, reverse) {
  const sign = reverse ? 1 : -1;
  return {
    x: 0,
    y: -depth * 14,
    z: -depth * Z_STEP,
    rotateZ: depth === 0 ? 0 : sign * depth * DECK_TILT,
    rotateY: 0,
    scale: Math.max(0.86, 1 - depth * 0.028),
  };
}

// Initial state: top card is straight; cards underneath form a fan of right (reverse=false) or left (reverse=true) top corners
function initialFanStack(i, reverse) {
  const sign = reverse ? 1 : -1;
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
  //Index for the active card so we can show topItem (light border on top) of the active card only
  const [activeIndex, setActiveIndex] = useState(0);

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    const cardsRefs = cardRefs.current.filter(Boolean);
    const cardsRefs2 = cardRefs2.current.filter(Boolean);
    const numberOfCards = cardsRefs.length;
    const numberOfCards2 = cardsRefs2.length;
    const deckCount = Math.max(numberOfCards, numberOfCards2);
    const steps = Math.max(1, deckCount - 1);

    const ctx = gsap.context(() => {
      const seg = 1 / steps;

      const initDeck = (list, reverse) => {
        list.forEach((el, i) => {
          const s = initialFanStack(i, reverse);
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

      initDeck(cardsRefs, false);
      initDeck(cardsRefs2, true);

      //Timeline where we pin the board and shuffle the cards , starting when top of the board is coming to the top of the viewport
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

      const flyAwayCard = (list, count, index, reverse) => {
        const card = list[index];
        if (!card) return;

        //Rotation of the card during the lift phase
        const liftRotate = reverse ? -CARD_LIFT_ROTATE : CARD_LIFT_ROTATE;
        const descentRotate = reverse ? -6 : 6;

        //Time for the card to lift and peak
        const timeToLift = index * seg;
        const timeToLiftEnd = timeToLift + seg * CARD_LIFT_FRAC;
        const timeToPeakEnd = timeToLiftEnd + seg * CARD_ASCENT_FRAC;
        const deckSpanY = (count - 1) * PEEK_UP + CARD_H * 0.46;
        const flyPeakY = -(deckSpanY + CARD_PEAK_MARGIN) * CARD_PEAK_EXTRA;

        //Lift the card
        tl.to(
          card,
          {
            xPercent: -50,
            yPercent: -50,
            rotateZ: liftRotate,
            y: CARD_LIFT_Y,
            z: 44,
            ease: "power2.out",
            duration: seg * CARD_LIFT_FRAC,
          },
          timeToLift,
        );

        //Peak to where card can be lifted
        tl.to(
          card,
          {
            xPercent: -50,
            yPercent: -50,
            y: flyPeakY,
            z: 88,
            rotateZ: 0,
            ease: "power2.out",
            duration: seg * CARD_ASCENT_FRAC,
          },
          timeToLiftEnd,
        );

        //Descend the card
        const tDesc = seg * CARD_DESCENT_FRAC;

        tl.to(
          card,
          {
            xPercent: -50,
            yPercent: -50,
            y: CARD_DROP_Y,
            z: -20,
            rotateZ: descentRotate,
            scale: 0.82,
            ease: "power2.in",
            duration: tDesc,
          },
          timeToPeakEnd,
        );

        //Fade out the card when descending
        tl.to(
          card,
          {
            opacity: 0,
            ease: "power2.in",
            duration: tDesc * CARD_DESCENT_FADE_FRAC,
          },
          timeToPeakEnd + tDesc * CARD_DESCENT_VISIBLE_FRAC,
        );
      };

      //Restack the deck when the card is descending
      const restackDeck = (list, count, index, reverse) => {
        for (let i = index + 1; i < count; i++) {
          const card = list[i];
          if (!card) continue;
          const depth = i - index - 1;
          const slotPosition = stackSlot(depth, reverse);
          const timteToRestack = index * seg;
          //Move the card to the slot position after the card is flown away
          tl.to(
            card,
            {
              xPercent: -50,
              yPercent: -50,
              x: slotPosition.x,
              y: slotPosition.y,
              z: slotPosition.z,
              rotateZ: slotPosition.rotateZ,
              rotateY: slotPosition.rotateY,
              scale: slotPosition.scale,
              zIndex: 1000 - depth,
              ease: "none",
              duration: seg,
            },
            timteToRestack,
          );
        }
      };

      for (let index = 0; index < steps; index++) {
        flyAwayCard(cardsRefs, numberOfCards, index, false);
        flyAwayCard(cardsRefs2, numberOfCards2, index, true);
        restackDeck(cardsRefs, numberOfCards, index, false);
        restackDeck(cardsRefs2, numberOfCards2, index, true);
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
                <div className={styles.topItem} />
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
