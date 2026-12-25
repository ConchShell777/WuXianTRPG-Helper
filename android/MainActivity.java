package cn.wuxian.trpg;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    static final String HOST="appassets.androidplatform.net";
    WebView web;
    ValueCallback<Uri[]> picker;
    String pending;

    boolean local(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getAuthority());
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        // Keep the WebView viewport itself inside the safe area, including fixed HTML controls.
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(0xff34271f);
        web=new WebView(this);
        frame.addView(web,FrameLayout.LayoutParams.MATCH_PARENT,FrameLayout.LayoutParams.MATCH_PARENT);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,w)->{
                android.graphics.Insets bars=w.getInsetsIgnoringVisibility(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                int keyboard=w.getInsets(WindowInsets.Type.ime()).bottom;
                v.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,keyboard));
                return WindowInsets.CONSUMED;
            });
        }
        // Android 8–10 use the default system-fitted content area and adjustResize.
        setContentView(frame);
        frame.requestApplyInsets();
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                String path=r.getUrl().getPath();
                return !local(r.getUrl()) || !("/search.html".equals(path)||"/character.html".equals(path)||"/abilities.html".equals(path)||"/atlas.html".equals(path)||"/enhancements.html".equals(path));
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri url=r.getUrl();
                String path=url.getPath();
                if(local(url)&&path!=null&&!path.contains("..")&&path.startsWith("/")){
                    String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":
                        path.endsWith(".json")||path.equals("/library")?"application/json":"text/html";
                    try{
                        return new WebResourceResponse(mime,mime.equals("text/html")&&path.endsWith(".htm")?null:"UTF-8",
                            getAssets().open(path.substring(1)));
                    }catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,null);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),1);
                return true;
            }
        });
        web.addJavascriptInterface(new Object(){
            @JavascriptInterface public void exportCard(String name,String json){
                runOnUiThread(()->{
                    if(pending!=null)return;
                    pending=json;
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                       .setType("application/json").putExtra(Intent.EXTRA_TITLE,name+".json"),2);
                });
            }
        },"TrpgAndroid");
        web.loadUrl("https://"+HOST+"/search.html");
    }

    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(request==1&&picker!=null){
            picker.onReceiveValue(uri==null?null:new Uri[]{uri});
            picker=null;
        }
        if(request==2&&pending!=null){
            String json=pending;
            pending=null;
            if(uri==null)return;
            try(OutputStream stream=getContentResolver().openOutputStream(uri,"wt")){
                if(stream==null)throw new IOException();
                stream.write(json.getBytes(StandardCharsets.UTF_8));
            }catch(IOException|SecurityException e){
                Toast.makeText(this,"导出失败",Toast.LENGTH_LONG).show();
                return;
            }
            Toast.makeText(this,"人物卡已导出",Toast.LENGTH_SHORT).show();
        }
    }
    @Override public void onBackPressed(){
        if(web.canGoBack())web.goBack();else super.onBackPressed();
    }
}
