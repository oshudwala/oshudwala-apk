import React, { useState } from 'react';
import { View, Image, StyleSheet, Platform } from 'react-native';

/**
 * Renders a cover-style image anchored to the TOP edge (top: 0) rather than center-cropped,
 * so portraits' faces/heads and storefronts' signboards/billboards stay cleanly visible.
 */
export default function TopCropImage({ source, style, resizeMode = 'cover', ...props }) {
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });

  const handleLayout = (e) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setBoxSize((prev) =>
        Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      );
    }
  };

  const handleLoad = (e) => {
    const src = e?.nativeEvent?.source;
    if (src?.width > 0 && src?.height > 0) {
      setNaturalSize({ width: src.width, height: src.height });
    }
  };

  let imgStyle = styles.defaultImg;

  if (Platform.OS === 'web') {
    imgStyle = [styles.webTopCover];
  } else if (
    boxSize.width > 0 &&
    boxSize.height > 0 &&
    naturalSize.width > 0 &&
    naturalSize.height > 0
  ) {
    const boxRatio = boxSize.width / boxSize.height;
    const imgRatio = naturalSize.width / naturalSize.height;

    if (imgRatio < boxRatio) {
      // Image is taller than box -> fit width, extend height downward from top: 0
      const renderedW = boxSize.width;
      const renderedH = renderedW / imgRatio;
      imgStyle = {
        position: 'absolute',
        top: 0,
        left: 0,
        width: renderedW,
        height: renderedH,
      };
    } else {
      // Image is wider than box -> fit height, center horizontally
      const renderedH = boxSize.height;
      const renderedW = renderedH * imgRatio;
      imgStyle = {
        position: 'absolute',
        top: 0,
        left: (boxSize.width - renderedW) / 2,
        width: renderedW,
        height: renderedH,
      };
    }
  }

  return (
    <View style={[styles.wrap, style]} onLayout={handleLayout}>
      <Image
        source={source}
        style={imgStyle}
        resizeMode={resizeMode}
        onLoad={handleLoad}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  defaultImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '130%',
  },
  webTopCover: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center top',
  },
});
