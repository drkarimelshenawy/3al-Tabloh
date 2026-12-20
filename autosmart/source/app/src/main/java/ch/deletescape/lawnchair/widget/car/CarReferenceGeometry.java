package ch.deletescape.lawnchair.widget.car;

/** Fractions measured in the approved portrait and landscape card artboards.
 * Values are relative to a card, not to screen pixels, so widgets stay resizable.
 */
final class CarReferenceGeometry {
    static final class MapSpec {
        final float searchTop,searchHeight,controlX,firstControlY,controlStep,controlDiameter;
        final boolean showMinus;
        MapSpec(float t,float h,float x,float first,float step,float d,boolean minus){
            searchTop=t;searchHeight=h;controlX=x;firstControlY=first;
            controlStep=step;controlDiameter=d;showMinus=minus;
        }
        float controlY(int index){return firstControlY+index*controlStep;}
    }

    static MapSpec map(boolean portraitCard) {
        // Portrait: compact compass / zoom / recenter. Landscape: adds visible minus.
        return portraitCard?new MapSpec(.058f,.208f,.91f,.411f,.218f,.205f,false):
                new MapSpec(.047f,.137f,.883f,.342f,.17f,.147f,true);
    }

    static float mediaArtwork(float width,float height){
        return Math.min(width*.260f,height*.450f);
    }

    static float mediaPlayDiameter(float width,float height){
        return Math.min(width*.223f,height*.374f);
    }

    static float weatherIcon(float width,float height){
        return Math.min(width*.266f,height*.530f);
    }

    private CarReferenceGeometry() {}
}
