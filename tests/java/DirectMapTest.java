package com.altabloh.app;
import com.sun.net.httpserver.HttpServer;
import com.sun.net.httpserver.HttpExchange;
import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.atomic.*;
public class DirectMapTest {
    static byte[] payload = new byte[3*1024*1024+13];
    static String sha;
    static AtomicInteger requests = new AtomicInteger(), ranges = new AtomicInteger();
    static AtomicBoolean pause = new AtomicBoolean();
    static String mode="normal";
    static int count;
    static void ok(boolean yes, String label) {if(!yes)throw new AssertionError(label);count++;System.out.println("PASS "+label);}
    static void handler(HttpExchange ex) throws IOException {
        try {
            if(ex.getRequestMethod().equals("HEAD")){ex.getResponseHeaders().set("Content-Length",String.valueOf(payload.length));ex.sendResponseHeaders(mode.equals("redirect")?302:200,-1);return;}
            requests.incrementAndGet();String range=ex.getRequestHeaders().getFirst("Range");
            int start=range!=null?Integer.parseInt(range.substring(6,range.length()-1)):0;
            if(range!=null)ranges.incrementAndGet();
            if(mode.equals("redirect")){ex.getResponseHeaders().set("Location","/map");ex.sendResponseHeaders(302,-1);return;}
            if(mode.equals("ignore"))start=0;
            int status=start>0?206:200;
            if(start>0)ex.getResponseHeaders().set("Content-Range","bytes "+(mode.equals("bad-range")?start+1:start)+"-"+(payload.length-1)+"/"+payload.length);
            if(mode.equals("encoding"))ex.getResponseHeaders().set("Content-Encoding","gzip");
            byte[] bytes=payload.clone();if(mode.equals("bad-sha"))bytes[bytes.length-1]^=1;
            if(mode.equals("size")){ex.sendResponseHeaders(status,10);ex.getResponseBody().write(new byte[10]);return;}
            ex.sendResponseHeaders(status,payload.length-start);
            if(mode.equals("truncated")){ex.getResponseBody().write(bytes,start,100000);return;}
            if(mode.equals("pause")){ex.getResponseBody().write(bytes,start,65536);ex.getResponseBody().flush();pause.set(true);return;}
            ex.getResponseBody().write(bytes,start,bytes.length-start);
        } finally {ex.close();}
    }
    static void transfer(URL url,File f) throws Exception {TripDirectMapDownload.transfer(url,f,payload.length,sha,pause,u->(HttpURLConnection)u.openConnection());}
    static void failure(URL url,File f,String label) throws Exception {try {transfer(url,f);throw new AssertionError(label);}catch(IOException expected){ok(true,label);}}
    public static void main(String[] args) throws Exception {
        new Random(17).nextBytes(payload);sha=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(payload));
        HttpServer server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);server.createContext("/map",DirectMapTest::handler);server.start();
        File f=Files.createTempFile("tabloh-test-",".part").toFile();URL url=new URL("http://127.0.0.1:"+server.getAddress().getPort()+"/map");
        try {
            ok(TripDirectMapDownload.published(url,payload.length),"HEAD exact size");ok(!TripDirectMapDownload.published(url,payload.length-1),"HEAD wrong size");
            transfer(url,f);ok(Arrays.equals(payload,Files.readAllBytes(f.toPath())),"full streaming >2 MiB");int before=requests.get();transfer(url,f);ok(before==requests.get(),"verified complete partial reused");
            Files.write(f.toPath(),Arrays.copyOf(payload,123456));before=ranges.get();transfer(url,f);ok(ranges.get()==before+1&&Arrays.equals(payload,Files.readAllBytes(f.toPath())),"206 resume exact bytes");
            mode="ignore";Files.write(f.toPath(),Arrays.copyOf(payload,123456));transfer(url,f);ok(Arrays.equals(payload,Files.readAllBytes(f.toPath())),"200 fallback restarts without append");
            mode="normal";Files.write(f.toPath(),new byte[123456]);before=requests.get();transfer(url,f);ok(requests.get()==before+2&&Arrays.equals(payload,Files.readAllBytes(f.toPath())),"damaged partial repaired by clean retry");
            mode="bad-range";Files.write(f.toPath(),Arrays.copyOf(payload,123456));failure(url,f,"wrong Content-Range rejected");ok(f.length()==123456,"invalid range preserves partial");
            mode="size";failure(url,f,"wrong Content-Length rejected");
            mode="redirect";failure(url,f,"redirect rejected");ok(!TripDirectMapDownload.published(url,payload.length),"HEAD redirect rejected");
            mode="encoding";failure(url,f,"encoded response rejected");
            mode="bad-sha";Files.write(f.toPath(),new byte[0]);failure(url,f,"wrong SHA rejected");ok(f.length()==0,"corrupt bytes cleared");
            mode="truncated";failure(url,f,"truncated response rejected");ok(f.length()>0&&f.length()<payload.length,"truncated partial retained");
            mode="normal";transfer(url,f);ok(Arrays.equals(payload,Files.readAllBytes(f.toPath())),"resume after interrupted connection");
            pause.set(true);before=requests.get();failure(url,f,"paused before network");ok(requests.get()==before,"pause does not initiate download");pause.set(false);
            ok(!TripDirectMapDownload.valid(25L*1024*1024+1,sha)&&!TripDirectMapDownload.valid(payload.length,"wrong"),"invalid metadata blocked");
            System.out.println(count+" assertions passed");
        } finally {f.delete();server.stop(0);}
    }
}
