package ch.deletescape.lawnchair.widget.car;

public final class CarReferenceGeometryTest {
    private static void close(float got,float expected,float tolerance){
        if(Math.abs(got-expected)>tolerance)throw new AssertionError(got+" != "+expected+" ± "+tolerance);
    }
    public static void main(String[] args){
        // Reference coordinates relative to the actual map card, normalized in production.
        CarReferenceGeometry.MapSpec land=CarReferenceGeometry.map(false);
        CarReferenceGeometry.MapSpec port=CarReferenceGeometry.map(true);
        close(land.searchTop*515,23,3);close(land.searchHeight*515,70,3);
        close(land.controlX*514,454,4);close(land.controlY(0)*515,176,5);
        close(land.controlY(3)*515,443,7);
        close(port.searchTop*309,18,3);close(port.searchHeight*309,65,3);
        close(port.controlX*884,804,4);close(port.controlY(0)*309,127,4);
        close(port.controlY(2)*309,265,7);
        if(!land.showMinus||port.showMinus)throw new AssertionError("Wrong control count");
        close(CarReferenceGeometry.mediaArtwork(443,280),116,4);
        close(CarReferenceGeometry.mediaPlayDiameter(443,280),98,8);
        close(CarReferenceGeometry.weatherIcon(443,209),115,7);
        for(CarReferenceGeometry.MapSpec spec:new CarReferenceGeometry.MapSpec[]{land,port}){
            for(int i=0;i<(spec.showMinus?4:3);i++){
                float y=spec.controlY(i), half=spec.controlDiameter*.5f;
                if(y-half<spec.searchTop+spec.searchHeight||y+half>=1
                        ||i>0&&y-spec.controlY(i-1)<spec.controlDiameter)
                    throw new AssertionError("Control overlaps the search, edge, or another control");
            }
        }
        System.out.println("PASS: reference card coordinates and bounds for both orientations");
    }
}
