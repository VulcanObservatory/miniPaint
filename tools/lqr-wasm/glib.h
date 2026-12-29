/* Minimal glib stand-in so liblqr compiles without the real glib. */
#ifndef LQR_GLIB_SHIM_H
#define LQR_GLIB_SHIM_H
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

typedef int gboolean;
typedef int gint;
typedef unsigned int guint;
typedef char gchar;
typedef unsigned char guchar;
typedef unsigned short guint16;
typedef unsigned int guint32;
typedef float gfloat;
typedef unsigned long gulong;
typedef double gdouble;
typedef intptr_t gssize;
typedef size_t gsize;
typedef void *gpointer;

#define G_BEGIN_DECLS
#define G_END_DECLS

#ifndef TRUE
#define TRUE 1
#define FALSE 0
#endif

#define g_try_new(type, n) ((type *)malloc(sizeof(type) * (size_t)(n)))
#define g_try_new0(type, n) ((type *)calloc((size_t)(n), sizeof(type)))
#define g_new(type, n) g_try_new(type, n)
#define g_new0(type, n) g_try_new0(type, n)
#define g_free(p) free(p)
#define g_malloc(n) malloc(n)
#define g_malloc0(n) calloc(1, n)

static inline gint g_atomic_int_get(const volatile gint *p) { return *p; }
static inline void g_atomic_int_set(volatile gint *p, gint v) { *p = v; }
static inline gint g_atomic_int_add(volatile gint *p, gint v) { gint old = *p; *p += v; return old; }
static inline gint g_atomic_int_inc(volatile gint *p) { return ++(*p); }
static inline gboolean g_atomic_int_dec_and_test(volatile gint *p) { return --(*p) == 0; }
static inline gint g_atomic_int_exchange_and_add(volatile gint *p, gint v) { gint old = *p; *p += v; return old; }
static inline gsize g_strlcpy(gchar *dst, const gchar *src, gsize size) {
	size_t len = strlen(src);
	if (size > 0) {
		size_t copy = len >= size ? size - 1 : len;
		memcpy(dst, src, copy);
		dst[copy] = '\0';
	}
	return len;
}
static inline void g_usleep(gulong usec) { (void)usec; }
#define g_assert(expr) ((void)0)
#define G_GNUC_CONST
#define G_GNUC_PURE
#define G_GNUC_DEPRECATED
#define G_GNUC_INTERNAL
#define G_STMT_START do
#define G_STMT_END while (0)
#define G_MAXFLOAT 3.402823466e+38F
#define G_MINFLOAT 1.175494351e-38F
#define G_MAXDOUBLE 1.7976931348623157e+308
#define G_MINDOUBLE 2.2250738585072014e-308
#define G_MAXINT 2147483647
#define G_MININT (-2147483647-1)
#define MAX(a, b) ((a) > (b) ? (a) : (b))
#define MIN(a, b) ((a) < (b) ? (a) : (b))
#define CLAMP(x, low, high) ((x) > (high) ? (high) : ((x) < (low) ? (low) : (x)))
#define g_return_if_fail(expr) do { if (!(expr)) return; } while (0)
#define g_return_val_if_fail(expr, val) do { if (!(expr)) return (val); } while (0)
#endif
