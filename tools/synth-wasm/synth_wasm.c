/*
Vulcan bridge: resynthesizer engine as a single-call WASM function.

Copyright (C) 2010, 2011 Lloyd Konneker (resynthesizer, GPLv3).
Bridge: Vulcan Observatory miniPaint fork, GPLv3.

In:  RGBA image (w*h*4), mask (w*h, 255 = synthesize this pixel), engine params.
Out: image buffer rewritten in place where mask was set.
*/
#include <stddef.h>
#include <emscripten/emscripten.h>
#include "imageBuffer.h"
#include "imageFormat.h"
#include "engineParams.h"

extern int
imageSynth(
  ImageBuffer * imageBuffer,
  ImageBuffer * mask,
  TImageFormat imageFormat,
  TImageSynthParameters* parameters,
  void (*progressCallback)(int, void*),
  void *contextInfo,
  int *cancelFlag
  );

static int synth_cancelled = 0;

static void noopProgress(int percent, void *ctx) { (void)percent; (void)ctx; }

EMSCRIPTEN_KEEPALIVE
void vulcan_synth_cancel(void) { synth_cancelled = 1; }

EMSCRIPTEN_KEEPALIVE
int
vulcan_synth(
  unsigned char* rgba,
  unsigned char* mask,
  int width,
  int height,
  int patchSize,
  int maxProbeCount,
  int matchContextType,
  int fillAlpha
  )
{
  ImageBuffer image;
  ImageBuffer maskBuffer;
  TImageSynthParameters params;

  image.data = rgba;
  image.width = (unsigned int)width;
  image.height = (unsigned int)height;
  image.rowBytes = (size_t)width * 4;

  maskBuffer.data = mask;
  maskBuffer.width = (unsigned int)width;
  maskBuffer.height = (unsigned int)height;
  maskBuffer.rowBytes = (size_t)width;

  setDefaultParams(&params);
  if (patchSize > 0) params.patchSize = (unsigned int)patchSize;
  if (maxProbeCount > 0) params.maxProbeCount = (unsigned int)maxProbeCount;
  if (matchContextType >= 0) params.matchContextType = matchContextType;

  synth_cancelled = 0;
  int rc = imageSynth(&image, &maskBuffer, T_RGBA, &params, noopProgress, NULL, &synth_cancelled);
  if (rc == 0 && fillAlpha) {
    int n = width * height;
    for (int i = 0; i < n; i++) if (mask[i]) rgba[i * 4 + 3] = 255;
  }
  return rc;
}
