// Swipe-down-to-dismiss for bottom sheets: drag the header/handle down past
// the threshold (or fast enough) and the sheet closes. The X button stays.
import { useRef } from 'react';
import { Animated, PanResponder } from 'react-native';

export function useSwipeDown(onClose) {
  const dy = useRef(new Animated.Value(0)).current;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
    onPanResponderMove: (_, g) => { if (g.dy > 0) dy.setValue(g.dy); },
    onPanResponderRelease: (_, g) => {
      if (g.dy > 100 || g.vy > 0.9) {
        Animated.timing(dy, { toValue: 800, duration: 160, useNativeDriver: true }).start(() => { dy.setValue(0); onClose(); });
      } else {
        Animated.spring(dy, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
      }
    },
    onPanResponderTerminate: () => { Animated.spring(dy, { toValue: 0, useNativeDriver: true }).start(); },
  })).current;
  return { dy, panHandlers: pan.panHandlers };
}
