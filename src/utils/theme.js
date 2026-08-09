export class ThemeProvider {
  constructor(dark_handler = () => {}, light_handler = () => {}) {   
    this.dark_handler = dark_handler;
    this.light_handler = light_handler;
    (this.isDark ? this.dark_handler : this.light_handler)(this);

    window.matchMedia("(prefers-color-scheme: dark)").addListener(e => {
      if (localStorage.getItem("theme") === null) (e.matches ? this.dark_handler : this.light_handler)(this);
    });
  }

  getSystemTheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  getTheme() {
    return (window.localStorage.getItem("theme") === null) ? 'system' : window.localStorage.getItem("theme");
  }

  isDark() {
    return ((window.localStorage.getItem("theme") === null) ? this.getSystemTheme() : window.localStorage.getItem("theme")) == 'dark';
  }

  setSystemTheme() {
    window.localStorage.removeItem("theme");
    return (this.isDark() ? this.dark_handler : this.light_handler)(this);
  }

  /**
   * @param {boolean} isdark
   */
  setTheme(isdark) {
    window.localStorage.setItem("theme", isdark ? "dark" : "light");
    return (isdark ? this.dark_handler : this.light_handler)(this);
  }

  toggleTheme() {
    return this.setTheme(!this.isDark());
  }
}