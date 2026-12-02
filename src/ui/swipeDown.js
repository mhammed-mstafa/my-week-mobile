// Swipe-down-to-dismiss for bottom sheets. The whole sheet listens (not just the handle): a downward drag that starts
// while the scrolled content is at the top takes over from the ScrollView and pulls the sheet down; past the
// threshold (or a fast flick) it closes. The X button stays. Capture phase, so inner scroll views cannot swallow it.
import { useRef } from 'react';
import { Animated, PanResponder } from 'react-native';

export function useSwipeDown(onClose) {
  const dy = useRef(new Animated.Value(0)).current;
  const top = useRef(true);
  const close = useRef(onClose);
  close.current = onClose;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponderCapture: (_, g) => top.current && g.dy > 8 && g.dy > Math.abs(g.dx) * 1.3,
    onMoveShouldSetPanResponder: (_, g) => top.current && g.dy > 8 && g.dy > Math.abs(g.dx) * 1.3,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => { if (g.dy > 0) dy.setValue(g.dy); },
    onPanResponderRelease: (_, g) => {
      if (g.dy > 80 || g.vy > 0.6) {
        Animated.timing(dy, { toValue: 900, duration: 160, useNativeDriver: true }).start(() => { dy.setValue(0); close.current(); });
      } else {
        Animated.spring(dy, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
      }
    },
    onPanResponderTerminate: () => { Animated.spring(dy, { toValue: 0, useNativeDriver: true }).start(); },
  })).current;
  // Spread on the sheet's ScrollView so the hook knows when the content is at the top.
  const scrollProps = { scrollEventThrottle: 16, onScroll: e => { top.current = e.nativeEvent.contentOffset.y <= 1; } };
  return { dy, panHandlers: pan.panHandlers, scrollProps };
}
