// Swipe-down-to-dismiss for bottom sheets, built on react-native-gesture-handler (the officially
// recommended gesture system for RN/Expo). The pan sits on the sheet container and uses manual
// activation: it only claims the touch when the content is scrolled to the very top and the drag
// is clearly downward. The inner ScrollView is RNGH's own, and its native recognizer is related to
// the pan with simultaneousWithExternalGesture so pan and scroll coexist instead of fighting over
// the touch stream (the documented Gesture.Native() pattern).
import { useRef } from 'react';
import { Animated } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';

export function useSwipeDown(onClose) {
  const dy = useRef(new Animated.Value(0)).current;
  const top = useRef(true);
  const start = useRef({ x: 0, y: 0 });
  const close = useRef(onClose);
  close.current = onClose;
  // The native recognizer of the RNGH ScrollView inside the sheet; attach it by wrapping the
  // ScrollView in <GestureDetector gesture={native}>.
  const native = Gesture.Native();
  const pan = Gesture.Pan()
    .manualActivation(true)
    .simultaneousWithExternalGesture(native)
    .onTouchesDown(e => {
      const t = e.changedTouches[0];
      if (t) start.current = { x: t.absoluteX, y: t.absoluteY };
    })
    .onTouchesMove((e, state) => {
      const t = e.changedTouches[0];
      if (!t) return;
      const ddy = t.absoluteY - start.current.y;
      const ddx = t.absoluteX - start.current.x;
      if (top.current && ddy > 8 && ddy > Math.abs(ddx) * 1.3) state.activate();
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
  // Spread on the sheet's ScrollView so the hook knows when the content is at the top.
  const scrollProps = { scrollEventThrottle: 16, onScroll: e => { top.current = e.nativeEvent.contentOffset.y <= 1; } };
  return { dy, pan, native, scrollProps };
}
