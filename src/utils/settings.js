export class SettingsProvider {
    constructor(parameters) {
        this.apply_btn = document.getElementById("reload");
        this.apply_btn.onclick = e => window.location.reload();

        this.reset_btn = document.getElementById("reset-reload");
        this.reset_btn.onclick = e => {
            window.localStorage.clear();
            window.location.reload();
        }
    
        this.minpfi = document.getElementById("min-pitch-freq");
        this.maxpfi = document.getElementById("max-pitch-freq");

        this.config_pitch();
        this.minpfi.onchange = ev => {
            this.set_config("min-pitch-freq", this.minpfi.value);
            this.config_pitch();
            this.show_settings_btn();
        };
        this.maxpfi.onchange = ev => {
            this.set_config("max-pitch-freq", this.maxpfi.value);
            this.config_pitch();
            this.show_settings_btn();
        };

        this.harmonic_count_i = document.getElementById("harmonic-count");
        this.harmonic_count_n = document.getElementById("harmonic-count-n");

        this.config_harmonic();
        this.harmonic_count_i.onchange = ev => {
            this.set_config("harmonic-count", this.harmonic_count_i.value);
            this.config_harmonic();
            this.show_settings_btn();
        };
    }

    get_config(name, default_value) {
        return window.localStorage.getItem(name) || default_value;
    }

    set_config(name, value) {
        return window.localStorage.setItem(name, value);
    }

    show_settings_btn() {
        document.querySelectorAll("#navbar button").forEach(e => {
            e.style.display = "none";
        });
        this.apply_btn.style.display = "flex";
        this.reset_btn.style.display = "flex";
    }

    config_pitch() {
        const minpf = this.get_config("min-pitch-freq", 0);
        const maxpf = this.get_config("max-pitch-freq", 350);
        this.minpfi.value = minpf;
        this.minpfi.max = maxpf;

        this.maxpfi.min = minpf;
        this.maxpfi.value = maxpf;
    }

    config_harmonic() {
        const n = this.get_config("harmonic-count", 12);
        this.harmonic_count_i.value = n;
        this.harmonic_count_n.innerText = n;
    }
}