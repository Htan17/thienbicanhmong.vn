package vn.tkbc.app;

import android.app.Activity;
import android.content.*;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.Gravity;
import android.view.View;
import android.widget.*;

/**
 * Mở app bằng Trusted Web Activity (nhân Chrome thật, không phải WebView): đăng nhập Google/X/Yahoo và
 * thông báo đẩy chạy như trên Chrome. Lần mở đầu hiện khung chào. Không dùng thư viện ngoài: gọi thẳng
 * ICustomTabsService (mã giao dịch theo AIDL của androidx.browser: warmup=1, newSession=2, cộng FIRST_CALL).
 */
public class MainActivity extends Activity {
    private static final String ACTION = "android.support.customtabs.action.CustomTabsService";
    private static final String SERVICE = "android.support.customtabs.ICustomTabsService";
    private static final int REQ = 1;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private ServiceConnection connection;
    private boolean opened;

    /** Đầu nhận callback của trình duyệt: không cần xử lý gì, chỉ trả lời để trình duyệt không lỗi. */
    private final Binder callback = new Binder() {
        @Override protected boolean onTransact(int code, Parcel data, Parcel reply, int flags) throws RemoteException {
            if (code >= FIRST_CALL_TRANSACTION && code <= LAST_CALL_TRANSACTION) {
                if (reply != null) {
                    reply.writeNoException();
                    if (code == FIRST_CALL_TRANSACTION + 6) reply.writeInt(0); // extraCallbackWithResult -> null
                }
                return true;
            }
            return super.onTransact(code, data, reply, flags);
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null && state.getBoolean("opened")) { opened = true; return; }
        if (getSharedPreferences("tkbc", MODE_PRIVATE).getBoolean("welcomed_101", false)) open();
        else showWelcome();
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); out.putBoolean("opened", opened); }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color); t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(0, dp(6), 0, dp(6));
        return t;
    }

    private void showWelcome() {
        int gold = Color.rgb(234, 179, 8), ink = Color.rgb(228, 228, 215);
        getWindow().setStatusBarColor(Color.rgb(6, 24, 15));
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL); box.setGravity(Gravity.CENTER);
        box.setPadding(dp(28), dp(24), dp(28), dp(24));
        ImageView logo = new ImageView(this);
        logo.setImageResource(getResources().getIdentifier("logo", "drawable", getPackageName()));
        box.addView(logo, new LinearLayout.LayoutParams(dp(128), dp(128)));
        box.addView(text("THIÊN KIÊU BÍ CẢNH", 24, gold, true));
        box.addView(text("Học ngoại ngữ như tu luyện", 15, ink, false));
        box.addView(text("Nhà phát triển: DTX Studio", 13, gold, false));
        box.addView(text("\n✔ Đăng nhập Google, X, Yahoo\n✔ Thông báo khi đã đóng app\n✔ Tiến trình đồng bộ theo tài khoản", 15, ink, false));
        box.addView(text("Cần có Chrome trên máy. Sau khi đăng nhập, bấm “Bật thông báo” và chọn Cho phép.", 13, Color.rgb(161, 161, 170), false));
        Button go = new Button(this);
        go.setText("VÀO BÍ CẢNH"); go.setTextColor(Color.BLACK); go.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable bg = new GradientDrawable(); bg.setColor(gold); bg.setCornerRadius(dp(8)); go.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(52)); lp.topMargin = dp(24);
        box.addView(go, lp);
        go.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                v.setEnabled(false);
                getSharedPreferences("tkbc", MODE_PRIVATE).edit().putBoolean("welcomed_101", true).apply();
                open();
            }
        });
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true); scroll.setBackgroundColor(Color.rgb(6, 24, 15));
        scroll.addView(box);
        setContentView(scroll);
    }

    private Uri url() { return Uri.parse(getString(getResources().getIdentifier("url", "string", getPackageName()))); }

    /** Ưu tiên Chrome; không có thì trình duyệt bất kỳ hỗ trợ Custom Tabs. */
    private String browser() {
        String first = null;
        for (ResolveInfo r : getPackageManager().queryIntentServices(new Intent(ACTION), 0)) {
            String p = r.serviceInfo.packageName;
            if ("com.android.chrome".equals(p)) return p;
            if (first == null) first = p;
        }
        return first;
    }

    private void open() {
        final String pkg = browser();
        if (pkg == null) { plain(); return; }
        connection = new ServiceConnection() {
            @Override public void onServiceConnected(ComponentName name, IBinder service) {
                if (opened) return;
                try {
                    Parcel d = Parcel.obtain(), r = Parcel.obtain();
                    d.writeInterfaceToken(SERVICE); d.writeLong(0);
                    service.transact(IBinder.FIRST_CALL_TRANSACTION + 1, d, r, 0); r.readException();
                    d.recycle(); r.recycle();
                    d = Parcel.obtain(); r = Parcel.obtain();
                    d.writeInterfaceToken(SERVICE); d.writeStrongBinder(callback);
                    service.transact(IBinder.FIRST_CALL_TRANSACTION + 2, d, r, 0); r.readException();
                    boolean ok = r.readInt() != 0;
                    d.recycle(); r.recycle();
                    if (!ok) { plain(); return; }
                    Bundle extras = new Bundle();
                    extras.putBinder("android.support.customtabs.extra.SESSION", callback);
                    Intent i = new Intent(Intent.ACTION_VIEW, url()).setPackage(pkg).putExtras(extras);
                    i.putExtra("android.support.customtabs.extra.LAUNCH_AS_TRUSTED_WEB_ACTIVITY", true);
                    i.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", Color.rgb(6, 24, 15));
                    opened = true;
                    startActivityForResult(i, REQ);
                } catch (Exception e) { plain(); }
            }
            @Override public void onServiceDisconnected(ComponentName name) { }
        };
        if (!bindService(new Intent(ACTION).setPackage(pkg), connection, Context.BIND_AUTO_CREATE)) { plain(); return; }
        handler.postDelayed(new Runnable() { @Override public void run() { if (!opened) plain(); } }, 10000);
    }

    private void plain() {
        if (opened) return;
        opened = true;
        // Dự phòng vẫn mở dạng Custom Tab (nằm trong app), không nhảy hẳn sang trình duyệt.
        Intent i = new Intent(Intent.ACTION_VIEW, url());
        Bundle extras = new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION", null);
        i.putExtras(extras);
        i.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", Color.rgb(6, 24, 15));
        String pkg = browser();
        if (pkg != null) i.setPackage(pkg);
        try { startActivity(i); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, "Máy chưa có trình duyệt. Hãy cài Chrome.", Toast.LENGTH_LONG).show(); }
        finish();
    }

    /** Người dùng thoát khỏi app trong Chrome -> đóng luôn lớp vỏ. */
    @Override protected void onActivityResult(int request, int result, Intent data) { if (request == REQ) finish(); }

    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (connection != null) try { unbindService(connection); } catch (IllegalArgumentException e) { }
        super.onDestroy();
    }
}
