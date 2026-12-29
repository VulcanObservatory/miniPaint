/**
 * A small compatibility layer for GIMP Python-Fu scripts.
 *
 * It is not libgimp and it is not GObject Introspection: it is a Python object named `pdb` plus a
 * `gimpfu` module, both implemented over Pillow, covering the calls that simple, non interactive
 * Python-Fu plug-ins use. Scripts written against the classic `from gimpfu import *` style run when
 * they stay inside this subset; anything that opens a dialog, draws with GEGL, or calls a PDB
 * function that is not here will fail, and the error names the missing call.
 *
 * The Python source below is loaded into the Python runtime before the user's script.
 */
const GIMP_PRELUDE = String.raw`
import sys, types, math
from PIL import Image, ImageFilter, ImageChops, ImageEnhance, ImageOps

class GimpCompatError(Exception):
    pass

class Drawable:
    """A layer or channel: the pixels plus the few properties the PDB reads."""
    def __init__(self, image, pil, name="Layer", visible=True):
        self.image = image
        self.pil = pil
        self.name = name
        self.visible = visible
        self.opacity = 100.0
        self.mode = 0

    @property
    def width(self):
        return self.pil.width

    @property
    def height(self):
        return self.pil.height

    def copy(self):
        return Drawable(self.image, self.pil.copy(), self.name, self.visible)

class Image_:
    def __init__(self, pil):
        self.pil = pil
        self.layers = []
        self.active_layer = None
        self.selection = None
        self.width = pil.width
        self.height = pil.height

    def add(self, drawable):
        self.layers.append(drawable)
        self.active_layer = drawable
        return drawable

    def add_layer(self, drawable, position=-1):
        return self.add(drawable)

    def remove_layer(self, drawable):
        if drawable in self.layers:
            self.layers.remove(drawable)

    def undo_group_start(self):
        return True

    def undo_group_end(self):
        return True

class Selection_:
    def __init__(self):
        self.bounds = None

def parse_color(value):
    """GIMP accepts '#RGB', '#RRGGBB' and (r, g, b) for a colour."""
    if isinstance(value, str):
        text = value.strip().lstrip("#")
        if len(text) == 3:
            text = "".join(ch * 2 for ch in text)
        if len(text) == 6:
            return (int(text[0:2], 16), int(text[2:4], 16), int(text[4:6], 16))
        raise GimpCompatError("cor invalida: " + str(value))
    return tuple(int(channel) for channel in list(value)[:3])

class Context_:
    def __init__(self):
        self.foreground = (0, 0, 0)
        self.background = (255, 255, 255)

def _require(value, what):
    if value is None:
        raise GimpCompatError("GIMP call needs a " + what)
    return value

class PDB:
    """The subset of the procedure database this layer implements."""

    # ---- images -------------------------------------------------------------------------------
    def gimp_image_new(self, width, height, image_type=0):
        return Image_(Image.new("RGBA", (int(width), int(height)), (0, 0, 0, 0)))

    def gimp_image_duplicate(self, image):
        copy = Image_(image.pil.copy())
        for layer in image.layers:
            copy.add(Drawable(copy, layer.pil.copy(), layer.name, layer.visible))
        return copy

    def gimp_image_width(self, image): return image.pil.width
    def gimp_image_height(self, image): return image.pil.height
    def gimp_image_get_active_layer(self, image): return image.active_layer
    def gimp_image_get_active_drawable(self, image): return image.active_layer
    def gimp_image_set_active_layer(self, image, layer): image.active_layer = layer
    def gimp_image_get_layers(self, image): return list(image.layers)
    def gimp_image_flush(self, image): return True
    def gimp_displays_flush(self): return True

    def gimp_image_scale(self, image, width, height):
        image.pil = image.pil.resize((int(width), int(height)), Image.LANCZOS)
        image.width, image.height = image.pil.width, image.pil.height
        for layer in image.layers:
            layer.pil = layer.pil.resize((image.width, image.height), Image.LANCZOS)

    def gimp_image_merge_visible_layers(self, image, mode=0):
        base = Image.new("RGBA", image.pil.size, (0, 0, 0, 0))
        for layer in image.layers:
            if layer.visible:
                base = Image.alpha_composite(base, layer.pil.convert("RGBA"))
        merged = image.add(Drawable(image, base, "Merged"))
        image.layers = [merged]
        return merged

    # ---- layers and drawables -----------------------------------------------------------------
    def gimp_layer_new(self, image, name, width, height, layer_type=0, opacity=100.0, mode=0):
        return Drawable(image, Image.new("RGBA", (int(width), int(height)), (0, 0, 0, 0)), name)

    def gimp_image_insert_layer(self, image, layer, parent=None, position=0):
        image.layers.append(layer)
        image.active_layer = layer

    def gimp_image_remove_layer(self, image, layer):
        if layer in image.layers:
            image.layers.remove(layer)
        image.active_layer = image.layers[-1] if image.layers else None

    def gimp_drawable_get_name(self, drawable): return drawable.name
    def gimp_item_set_name(self, drawable, name): drawable.name = name
    def gimp_item_get_name(self, drawable): return drawable.name
    def gimp_item_set_visible(self, drawable, visible): drawable.visible = bool(visible)
    def gimp_item_get_visible(self, drawable): return drawable.visible
    def gimp_layer_set_opacity(self, drawable, opacity): drawable.opacity = opacity
    def gimp_layer_get_opacity(self, drawable): return drawable.opacity

    def gimp_drawable_mask_bounds(self, drawable):
        return (0, 0, drawable.pil.width, drawable.pil.height)

    def gimp_drawable_width(self, drawable): return drawable.pil.width
    def gimp_drawable_height(self, drawable): return drawable.pil.height

    def gimp_layer_scale(self, drawable, width, height, local_origin=True):
        drawable.pil = drawable.pil.resize((int(width), int(height)), Image.LANCZOS)

    def gimp_drawable_get_pixel(self, drawable, x, y):
        pixel = drawable.pil.convert("RGBA").getpixel((int(x), int(y)))
        return (1, list(pixel))

    def gimp_drawable_set_pixel(self, drawable, x, y, num_channels, pixel):
        rgba = tuple(list(pixel)[:4] + [255] * (4 - len(list(pixel)[:4])))
        drawable.pil.putpixel((int(x), int(y)), rgba)

    # ---- pixel operations ---------------------------------------------------------------------
    def gimp_drawable_fill(self, drawable, fill_type=0):
        color = context.background if fill_type in (1, 3) else context.foreground
        fill = Image.new("RGBA", drawable.pil.size, tuple(color)[:3] + (255,))
        drawable.pil.paste(fill, (0, 0))

    def gimp_edit_fill(self, drawable, fill_type=0):
        return self.gimp_drawable_fill(drawable, fill_type)

    def gimp_drawable_brightness_contrast(self, drawable, brightness=0.0, contrast=0.0):
        image = drawable.pil
        image = ImageEnhance.Brightness(image).enhance(1.0 + float(brightness))
        drawable.pil = ImageEnhance.Contrast(image).enhance(1.0 + float(contrast))

    def gimp_drawable_desaturate(self, drawable, mode=0):
        drawable.pil = ImageOps.grayscale(drawable.pil).convert("RGBA")

    def gimp_drawable_hue_saturation(self, drawable, hue=0.0, saturation=0.0, lightness=0.0):
        hsv = drawable.pil.convert("RGBA")
        image = ImageEnhance.Color(hsv).enhance(1.0 + float(saturation))
        drawable.pil = ImageEnhance.Brightness(image).enhance(1.0 + float(lightness))

    def gimp_drawable_blur(self, drawable, radius=5.0):
        drawable.pil = drawable.pil.filter(ImageFilter.GaussianBlur(float(radius)))

    def gimp_drawable_sharpen(self, drawable, percent=50.0):
        drawable.pil = drawable.pil.filter(ImageFilter.UnsharpMask(radius=2, percent=int(percent)))

    def gimp_image_convert_grayscale(self, image):
        image.pil = ImageOps.grayscale(image.pil).convert("RGBA")
        for layer in image.layers:
            layer.pil = ImageOps.grayscale(layer.pil).convert("RGBA")

    # ---- context and selection ----------------------------------------------------------------
    def gimp_context_set_foreground(self, color):
        context.foreground = parse_color(color)

    def gimp_context_set_background(self, color):
        context.background = parse_color(color)

    def gimp_context_get_foreground(self):
        return context.foreground

    def gimp_context_push(self): return True
    def gimp_context_pop(self): return True

    def gimp_selection_all(self, image):
        image.selection = (0, 0, image.pil.width, image.pil.height)

    def gimp_selection_none(self, image):
        image.selection = None

    def gimp_image_get_selection(self, image):
        return Selection_()

    def gimp_drawable_edit_clear(self, drawable):
        drawable.pil.paste((0, 0, 0, 0), (0, 0, drawable.pil.width, drawable.pil.height))

    # ---- calls real Python-Fu scripts make ------------------------------------------------
    def gimp_layer_resize(self, layer, width, height, offx, offy):
        canvas = Image.new("RGBA", (int(width), int(height)), (0, 0, 0, 0))
        canvas.paste(layer.pil, (int(offx), int(offy)))
        layer.pil = canvas

    def gimp_image_lower_layer(self, image, layer):
        if layer in image.layers:
            image.layers.remove(layer)
            image.layers.insert(0, layer)

    def gimp_image_raise_layer(self, image, layer):
        if layer in image.layers:
            image.layers.remove(layer)
            image.layers.append(layer)

    def gimp_image_merge_down(self, image, layer, mode=0):
        index = image.layers.index(layer)
        if index == 0:
            return layer
        below = image.layers[index - 1]
        below.pil = Image.alpha_composite(below.pil.convert("RGBA"), layer.pil.convert("RGBA"))
        image.layers.remove(layer)
        image.active_layer = below
        return below

    def gimp_drawable_set_name(self, drawable, name):
        drawable.name = name

    def gimp_brushes_set_brush(self, name):
        return True

    def gimp_image_rotate(self, image, rotate_type=0):
        angle = {0: 90, 1: 180, 2: 270}.get(int(rotate_type), 180)
        for layer in image.layers:
            layer.pil = layer.pil.rotate(angle, expand=False)
        image.pil = image.pil.rotate(angle, expand=False)

    def gimp_edit_stroke(self, drawable):
        from PIL import ImageDraw
        draw = ImageDraw.Draw(drawable.pil)
        draw.rectangle([0, 0, drawable.pil.width - 1, drawable.pil.height - 1], outline=tuple(context.foreground) + (255,), width=1)

    def script_fu_drop_shadow(self, image, drawable, offset_x=8, offset_y=8, blur=15, color="#000000", opacity=80, resize=1):
        alpha = drawable.pil.convert("RGBA").split()[3]
        shadow = Image.new("RGBA", drawable.pil.size, (0, 0, 0, 0))
        shadow.putalpha(alpha)
        shadow = shadow.filter(ImageFilter.GaussianBlur(float(blur) / 4.0))
        base = Image.new("RGBA", drawable.pil.size, (0, 0, 0, 0))
        base.paste(shadow, (int(offset_x), int(offset_y)))
        drawable.pil = Image.alpha_composite(base, drawable.pil.convert("RGBA"))


pdb = PDB()
context = Context_()

class GimpNamespace:
    """The gimp module of Python-Fu: what is not on the PDB but scripts still call."""
    def __getattr__(self, name):
        target = getattr(pdb, name, None)
        if target is None:
            target = getattr(pdb, "gimp_" + name, None)
        if target is not None:
            return target
        raise GimpCompatError("gimp." + name + " nao existe nesta camada de compatibilidade")

    def image_list(self):
        return [gimp_image] if "gimp_image" in globals() else []

gimp = GimpNamespace()

# classic Python-Fu import surface: from gimpfu import *
gimpfu = types.ModuleType("gimpfu")
gimpfu.pdb = pdb
gimpfu.gimp = gimp
gimpfu.context = context
gimpfu.RUN_NONINTERACTIVE = 1
gimpfu.RUN_INTERACTIVE = 0
gimpfu.RGB = 0
gimpfu.RGBA_IMAGE = 0
gimpfu.LAYER_MODE_NORMAL = 0
gimpfu.FOREGROUND_FILL = 0
gimpfu.BACKGROUND_FILL = 1
gimpfu.GimpCompatError = GimpCompatError
# the parameter type constants a Python-Fu script names in register()
for _name, _value in {
    "PF_IMAGE": 1, "PF_DRAWABLE": 2, "PF_INT": 3, "PF_FLOAT": 4, "PF_STRING": 5,
    "PF_COLOR": 6, "PF_BOOL": 7, "PF_FILE": 8, "PF_PALETTE": 9, "PF_VECTORS": 10,
    "PF_BRUSH": 11, "PF_PATTERN": 12, "PF_GRADIENT": 13, "PF_FONT": 14,
    "PF_LAYER": 15, "PF_CHANNEL": 16, "PF_TEXT_LAYER": 17, "PF_IMAGE_TYPE": 18,
}.items():
    setattr(gimpfu, _name, _value)
    globals()[_name] = _value
sys.modules["gimpfu"] = gimpfu

def register(*args, **kwargs):
    """A Python-Fu script registers its procedure here; the panel calls the function itself."""
    return None

def main():
    return None

def gimp_image_from_pil(pil):
    image = Image_(pil.convert("RGBA"))
    image.add(Drawable(image, image.pil.copy(), "Background"))
    return image

def gimp_image_to_pil(image):
    # a script may grow a layer past the canvas (a margin, a shadow), so the result is the union
    width = max([image.pil.width] + [layer.pil.width for layer in image.layers])
    height = max([image.pil.height] + [layer.pil.height for layer in image.layers])
    base = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    for layer in image.layers:
        if layer.visible:
            base.alpha_composite(layer.pil.convert("RGBA"), (0, 0))
    return base
`;

export default GIMP_PRELUDE;
