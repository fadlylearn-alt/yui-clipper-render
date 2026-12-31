import React from 'react';
import {Composition} from 'remotion';
import {ClipEdit, DURATION_FRAMES, FPS} from './Video';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="ClipEdit"
    component={ClipEdit}
    durationInFrames={DURATION_FRAMES}
    fps={FPS}
    width={1080}
    height={1920}
  />
);
