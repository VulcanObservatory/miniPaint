/*
 * Small C entry points for the WASM build of liblqr.
 *
 * The JS side keeps the pixels; this side only needs a buffer, the size, and the target width.
 * lqr_resize_rgba() carves the image and writes the result back into the same buffer, returning the
 * number of pixels it produced (negative codes explain the refusal).
 */
#include <stdlib.h>
#include <string.h>
#include <lqr/lqr_all.h>
#include <lqr/lqr_carver_priv.h>

static unsigned char *pixels = 0;
static size_t pixels_len = 0;
static LqrCarver *last_carver = 0;
static int last_status = 0;

unsigned char *lqr_buffer(size_t length) {
	if (pixels_len < length) {
		free(pixels);
		pixels = (unsigned char *)malloc(length);
		pixels_len = length;
	}
	return pixels;
}

/* diagnostics for the binding: what the carver thinks its state is */
int lqr_debug_state(void) {
	if (!last_carver) {
		return -1;
	}
	return (int)g_atomic_int_get(&last_carver->state);
}

int lqr_debug_status(void) {
	return last_status;
}

int lqr_debug_enl_step(void) {
	if (!last_carver) {
		return -1;
	}
	return (int)(last_carver->enl_step * 100);
}

int lqr_resize_rgba(int width, int height, int target_width, int channels) {
	if (!pixels) { return -1; }
	if (width <= 0 || height <= 0) { return -2; }
	if (target_width <= 0 || target_width >= width) { return -3; }
	if (channels != 3 && channels != 4) { channels = 4; }

	LqrCarver *carver = lqr_carver_new(pixels, width, height, channels);
	if (!carver) { return -4; }
	lqr_carver_set_preserve_input_image(carver);
	LqrRetVal init_status = lqr_carver_init(carver, 1, 0);
	last_carver = carver;
	last_status = (int)init_status;
	if (init_status != LQR_OK) {
		return -200 + (int)init_status;
	}

	LqrRetVal status = lqr_carver_resize(carver, target_width, height);
	last_status = (int)status;
	if (status != LQR_OK) {
		return -100 + (int)status;
	}

	int new_width = lqr_carver_get_width(carver);
	int new_height = lqr_carver_get_height(carver);
	size_t needed = (size_t)new_width * (size_t)new_height * (size_t)channels;
	unsigned char *result = lqr_buffer(needed);
	if (!result) {
		return -5;
	}
	gint x = 0;
	gint y = 0;
	guchar *pixel = 0;
	lqr_carver_scan_reset(carver);
	size_t offset = 0;
	while (lqr_carver_scan(carver, &x, &y, &pixel) && offset + (size_t)channels <= needed) {
		for (int c = 0; c < channels; c++) {
			result[offset++] = pixel[c];
		}
	}
	lqr_carver_destroy(carver);
	last_carver = 0;
	return new_width * new_height;
}
