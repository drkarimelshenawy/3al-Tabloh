package ch.deletescape.lawnchair;

/** One Pulse layout, three independent palettes. Values are opaque sRGB. */
public final class CarPulsePalette {
    public final int background, backdrop, panelTop, panelBottom, ink, muted, accent, dial, rim, red;
    private CarPulsePalette(int background,int backdrop,int panelTop,int panelBottom,int ink,
                            int muted,int accent,int dial,int rim,int red){
        this.background=background;this.backdrop=backdrop;this.panelTop=panelTop;
        this.panelBottom=panelBottom;this.ink=ink;this.muted=muted;this.accent=accent;
        this.dial=dial;this.rim=rim;this.red=red;
    }
    private static final CarPulsePalette[] COLORS={
        new CarPulsePalette(0xff101216,0xff21262e,0xff272c34,0xff15181e,0xfff8ebd8,
                0xffc4c8d0,0xffffb447,0xff101318,0xff6b7079,0xffc44b42),
        new CarPulsePalette(0xffe6edf6,0xffa9b9ce,0xfff3f7fd,0xffcfdaeb,0xff101e39,
                0xff3a5174,0xff234ce4,0xffeaf2ff,0xff8799b4,0xffba263a),
        new CarPulsePalette(0xff071a1c,0xff1e4043,0xff244447,0xff102729,0xfff9ebd7,
                0xffbed1cf,0xffed9b54,0xff0b2223,0xff65898a,0xffc24a44)
    };
    public static int index(int value){return value>=0&&value<COLORS.length?value:0;}
    public static CarPulsePalette at(int value){return COLORS[index(value)];}
}
