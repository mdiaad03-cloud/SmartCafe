package com.smartcafe.smartcafe.config;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import jakarta.servlet.http.HttpServletRequest;
// The one place that decides which address a request counts for in the rate limits.
@Component
public class ClientAddress {
    private static final Pattern IPV4=Pattern.compile("[0-9.]{7,15}");
    private static final Pattern IPV6=Pattern.compile("[0-9a-fA-F:]{2,45}");
    private final boolean trustCloudflareIp;
    private final byte[] edgeSecret;
    public ClientAddress(boolean trustCloudflareIp){
        this(trustCloudflareIp, "");
    }
    @Autowired
    public ClientAddress(@Value("${app.trust-cloudflare-ip:false}") boolean trustCloudflareIp,@Value("${app.edge.secret:}") String edgeSecret){
        this.trustCloudflareIp=trustCloudflareIp;
        this.edgeSecret=edgeSecret!=null&&!edgeSecret.isBlank()?edgeSecret.getBytes(StandardCharsets.UTF_8):null;
    }
    public String of(HttpServletRequest request){
        if(edgeSecret!=null){
            String provided=request.getHeader("X-Edge-Secret");
            if(provided!=null&&MessageDigest.isEqual(edgeSecret, provided.getBytes(StandardCharsets.UTF_8))){
                String realIp=request.getHeader("X-Real-Client-IP");
                if(realIp!=null){
                    String cleaned=realIp.strip();
                    if(isLiteralIp(cleaned)){
                        return toKey(cleaned);
                    }
                }
            }
        }
        String cloudflare=trustCloudflareIp?request.getHeader("CF-Connecting-IP"):null;
        return toKey(cloudflare!=null&&!cloudflare.isBlank()?cloudflare.strip():request.getRemoteAddr());
    }
    private static boolean isLiteralIp(String value){
        return IPV4.matcher(value).matches()||IPV6.matcher(value).matches();
    }
    // One home or phone gets a whole IPv6 /64, so the address counts by its first 64 bits.
    static String toKey(String ip){
        if(ip==null||ip.indexOf(':')<0){
            return String.valueOf(ip);
        }
        try{
            byte[] address=InetAddress.getByName(ip).getAddress();
            return address.length==16?HexFormat.of().formatHex(Arrays.copyOf(address, 8)):InetAddress.getByAddress(address).getHostAddress();
        }catch(UnknownHostException e){
            return ip;
        }
    }
}
