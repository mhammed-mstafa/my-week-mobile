// Swipe-down-to-dismiss for bottom sheets, built on react-native-gesture-handler (the officially
// recommended gesture system for RN/Expo).
//
// Design (evidence notes in the v0.4.5 commit message):
// - Each sheet's Modal content is wrapped in its own GestureHandlerRootView. On Android an RN
//   Modal is a separate Dialog window, outside the app's root view, so RNGH only receives touch
//   events if a root view exists inside the Modal.
// - The sheet container carries a pan with manual activation: it only claims the touch when the
//   content is scrolled to the very top and the drag is clearly downward. Until then the inner
//   ScrollView (plain RN) keeps the touch stream, because RNGH only intercepts it once a handler
//   actually activates (root-helper interception).
// - The header/handle carries a second pan without the at-top condition, so the sheet is always
//   grabbable from its top chrome even when the content is scrolled.
import { useRef } from 'react';
import { Animated } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';

export function useSwipeDown(onClose) {
  const dy = useRef(new Animated.Value(0)).current;
  const top = useRef(true);
  const start = useRef({ x: 0, y: 0 });
  const close = useRef(onClose);
  close.current = onClose;
  const makePan = needTop =>
    Gesture.Pan()
      .manualActivation(true)
      .onTouchesDown(e => {
        const t = e.changedTouches[0];
        if (t) start.current = { x: t.absoluteX, y: t.absoluteY };
      })
      .onTouchesMove((e, state) => {
        const t = e.changedTouches[0];
        if (!t) return;
        const ddy = t.absoluteY - start.current.y;
        const ddx = t.absoluteX - start.current.x;
        if ((!needTop || top.current) && ddy > 8 && ddy > Math.abs(ddx) * 1.3) state.activate();
        else if (ddy < -8 || Math.abs(ddx) > 24) state.fail();
      })
      .onUpdate(e => { if (e.translationY > 0) dy.setValue(e.translationY); })
      .onEnd(e => {
        if (e.translationY > 80 || e.velocityY > 600) {
          Animated.timing(dy, { toValue: 900, duration: 160, useNativeDriver: true }).start(() => { dy.setValue(0); close.current(); });
        } else {
          Animated.spring(dy, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        }
      });
  const pan = makePan(true);       // sheet container: only when scrolled to top
  const headerPan = makePan(false); // header/handle: always
  // Spread on the sheet's ScrollView so the hook knows when the content is at the top.
  const scrollProps = { scrollEventThrottle: 16, onScroll: e => { top.current = e.nativeEvent.contentOffset.y <= 1; } };
  return { dy, pan, headerPan, scrollProps };
}
