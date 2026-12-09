package com.altabloh.app;

import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Locale;
import javax.net.ssl.HttpsURLConnection;

/** Private-cache transfer. Never installs or exposes an APK. */
final class AppCoreApkTransfer {
    static final long MAX_BYTES = 512L * 1024 * 1024;
    interface Progress { void bytes(long downloaded, long total); }
    static boolean digest(String s) { return s != null && s.matches("[a-f0-9]{64}"); }
    static boolean initialUrl(URI u) {
        return secure(u) && "github.com".equalsIgnoreCase(u.getHost()) && u.getRawQuery()==null
            && u.getRawPath().matches("/drkarimelshenawy/(?:3al-Tabloh|AppCore)/releases/download/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+[.]apk");
    }
    static boolean secure(URI u) {
        return u!=null && "https".equalsIgnoreCase(u.getScheme()) && u.getHost()!=null
            && u.getUserInfo()==null && (u.getPort()==-1 || u.getPort()==443) && u.getRawFragment()==null;
    }
    static boolean redirectUrl(URI u) {
        if(!secure(u))return false;
        String h=u.getHost().toLowerCase(Locale.ROOT);
        return initialUrl(u)||h.equals("release-assets.githubusercontent.com")||h.equals("objects.githubusercontent.com");
    }
    static String sha256(File file) throws Exception {
        MessageDigest md=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new FileInputStream(file)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)md.update(b,0,n);}
        StringBuilder hex=new StringBuilder(64);for(byte b:md.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255));return hex.toString();
    }
    static boolean canRetry(IOException error) {
        if(error instanceof EOFException||error instanceof SocketException||error instanceof SocketTimeoutException
            ||error instanceof UnknownHostException)return true;
        String text=error.getMessage();
        return text!=null&&(text.equals("Download HTTP 408")||text.equals("Download HTTP 429")||text.matches("Download HTTP 5[0-9]{2}"));
    }
    static boolean rangeMatches(String value,long offset,long total) {
        return ("bytes "+offset+"-"+(total-1)+"/"+total).equals(value);
    }
    static void copy(InputStream in,File part,long offset,long size,Progress progress) throws IOException {
        if(offset<0||offset>=size||part.length()!=offset)throw new IOException("Invalid partial file");
        try(FileOutputStream out=new FileOutputStream(part,offset>0)){
            byte[] buf=new byte[65536];long count=offset;int n;progress.bytes(count,size);
            while((n=in.read(buf))!=-1){if(n>size-count)throw new IOException("Unexpected extra bytes");out.write(buf,0,n);count+=n;progress.bytes(count,size);}
            out.getFD().sync();if(count!=size)throw new EOFException("Incomplete download");
        }
    }
    static File download(URI url,File part,long size,String sha,Progress progress) throws Exception {
        if(!initialUrl(url)||!digest(sha)||size<1||size>MAX_BYTES)throw new IOException("Invalid release");
        if(part.length()>size || (part.length()==size&&!sha.equals(sha256(part)))){if(!part.delete())throw new IOException("Cannot clear invalid partial");}
        if(part.length()==size){progress.bytes(size,size);return part;}
        long offset=part.length();URI next=url;
        for(int hops=0;hops<=5;hops++){
            if(!redirectUrl(next))throw new IOException("Unsafe redirect");
            HttpsURLConnection c=(HttpsURLConnection)next.toURL().openConnection();
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(20000);c.setRequestProperty("Accept-Encoding","identity");
            if(offset>0)c.setRequestProperty("Range","bytes="+offset+"-");
            try{
                int status=c.getResponseCode();
                if(status==301||status==302||status==303||status==307||status==308){String location=c.getHeaderField("Location");if(location==null)throw new IOException("Missing redirect");next=next.resolve(location);continue;}
                if(status==200&&offset>0){if(!part.delete())throw new IOException("Cannot restart download");offset=0;}
                if(status!=200&&status!=206)throw new IOException("Download HTTP "+status);
                if(status==206&&!rangeMatches(c.getHeaderField("Content-Range"),offset,size))throw new IOException("Invalid content range");
                String encoding=c.getHeaderField("Content-Encoding");if(encoding!=null&&!encoding.equalsIgnoreCase("identity"))throw new IOException("Unexpected encoding");
                long length=c.getContentLengthLong();if(length>=0&&length!=size-offset)throw new IOException("Unexpected response size");
                try(InputStream in=c.getInputStream()){copy(in,part,offset,size,progress);}
                if(!sha.equals(sha256(part))){part.delete();throw new IOException("APK digest mismatch");}
                return part;
            }finally{c.disconnect();}
        }
        throw new IOException("Too many redirects");
    }
}
