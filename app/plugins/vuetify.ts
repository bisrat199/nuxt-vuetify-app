import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'

export default defineNuxtPlugin((nuxtApp) => {
  const vuetify = createVuetify({
    components,
    directives,
    theme: {
      defaultTheme: 'light',
      themes: {
        light: {
          colors: {
            primary: '#0f766e',
            secondary: '#1f2937',
            background: '#f8fafc'
          }
        }
      }
    }
  })

  nuxtApp.vueApp.use(vuetify)
})
