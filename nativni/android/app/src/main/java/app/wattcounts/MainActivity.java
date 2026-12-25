package app.wattcounts;

import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Soubor.class);
        super.onCreate(savedInstanceState);
        // Při měření stojí telefon opodál a displej nesmí zhasnout, natáčení by se zastavilo.
        // shortcut: platí pro celou aplikaci, jen pro Měřit to půjde s vlastním doplňkem, až bude vadit baterii
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // Světlé ikony v liště nahoře i dole, pod nimi tmavé pozadí aplikace.
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));
        // Stránka nepočítá s lištami a výřezem kamery, proto ji držet mezi nimi a nad klávesnicí
        // (v capacitor.config.json je SystemBars.insetsHandling "disable", aby se nastavení nepraly).
        int vse = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
        ViewCompat.setOnApplyWindowInsetsListener(getWindow().getDecorView(), (v, insets) -> {
            Insets lista = insets.getInsets(vse);
            Insets klavesnice = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(lista.left, lista.top, lista.right, Math.max(lista.bottom, klavesnice.bottom));
            // Okraje už drží odsazení, stránce předat nulové (CONSUMED by WebView nepřepočítal, viz SystemBars.java).
            return new WindowInsetsCompat.Builder(insets)
                .setInsets(vse | WindowInsetsCompat.Type.ime(), Insets.NONE)
                .build();
        });
    }
}
