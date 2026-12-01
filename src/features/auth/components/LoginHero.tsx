import { IconBox, IconCart, IconChart, IconFlower, IconTruck } from '@/components/icons'

const modules = [
  { label: 'จัดซื้อ', Icon: IconCart },
  { label: 'ขนส่ง', Icon: IconTruck },
  { label: 'ผลิต', Icon: IconBox },
  { label: 'ขาย', Icon: IconChart },
]

/** Artwork side of the login page, in the navigation's Ink Coral colors */
export function LoginHero() {
  return (
    <section
      aria-label="Bangkok Flower"
      className="relative flex h-65 shrink-0 flex-col overflow-hidden bg-linear-to-b from-nav to-nav-deep px-6 py-7 text-nav-ink sm:h-auto sm:min-h-135 sm:justify-between sm:gap-7 sm:px-14 sm:pt-10 sm:pb-20 split:min-h-dvh split:flex-[1.35_1_0] split:gap-10 split:px-18 split:py-14"
    >
      <picture>
        <source media="(min-width: 64rem) and (orientation: landscape)" srcSet="/login/art-wide.svg" />
        <source media="(min-width: 40rem)" srcSet="/login/art-tablet.svg" />
        <img src="/login/art-mobile.svg" alt="" className="pointer-events-none absolute inset-0 size-full object-cover" />
      </picture>
      <div aria-hidden="true" className="absolute inset-0 hidden bg-linear-to-r from-nav-deep/70 via-nav-deep/30 via-45% to-transparent to-70% sm:block" />
      <img
        src="/login/people.svg"
        alt="ภาพประกอบพนักงานจัดดอกไม้ถือช่อดอกไม้ และพนักงานส่งของถือกล่อง"
        className="pointer-events-none absolute right-1 bottom-4.5 w-37 sm:right-6 sm:bottom-2 sm:w-72.5 split:right-9 split:bottom-0 split:max-h-[56%] split:w-[44%] split:max-w-105 split:object-contain split:object-bottom"
      />

      <div className="relative flex items-center gap-3.5 sm:gap-4">
        <span
          aria-hidden="true"
          className="relative grid size-13.5 shrink-0 place-items-center rounded-full border-2 border-theme/65 bg-white/6 after:absolute after:bottom-0 after:left-0 after:size-2.5 after:rounded-full after:bg-theme after:shadow-theme sm:size-16 split:size-18"
        >
          <IconFlower className="size-7 sm:size-8.5 split:size-9.5" />
        </span>
        <span className="flex flex-col">
          <b className="text-[1.4375rem] leading-tight font-extrabold sm:text-[1.75rem] split:text-[2rem]">Bangkok Flower</b>
          <span className="text-sm text-nav-muted sm:text-base">ระบบบริหารการขาย</span>
        </span>
      </div>

      <div className="relative hidden flex-col gap-2.5 sm:flex split:mt-20 split:gap-5">
        <h2 className="text-[2.75rem] leading-[1.3] font-bold split:text-[2.875rem]">
          <span className="block">จัดการทุกงาน</span>
          <span className="block">ตั้งแต่ต้นจนจบ</span>
          <span className="block w-fit bg-linear-to-r from-theme to-theme-light bg-clip-text text-transparent">ครบในที่เดียว</span>
        </h2>
        <p className="text-[1.0625rem] leading-relaxed text-nav-muted split:max-w-75">
          จัดซื้อ ขนส่ง ผลิต และขาย เชื่อมข้อมูลถึงกันในระบบเดียว
        </p>
      </div>

      <ul className="relative hidden flex-wrap gap-2 sm:flex split:max-w-72.5">
        {modules.map(({ label, Icon }) => (
          <li
            key={label}
            className="flex h-12 items-center gap-2.5 rounded-2xl border border-white/18 bg-white/8 pr-3.5 pl-3 text-[0.9375rem] split:h-auto split:w-16 split:flex-col split:gap-2 split:border-0 split:bg-transparent split:p-0 split:text-sm split:text-nav-muted"
          >
            <span className="grid place-items-center text-theme split:size-13 split:rounded-2xl split:border split:border-white/18 split:bg-white/8">
              <Icon className="size-5.5 split:size-6.5" />
            </span>
            {label}
          </li>
        ))}
      </ul>

      {/* White edges that join the artwork to the form: a curve when side by side, a wave when stacked */}
      <svg aria-hidden="true" viewBox="0 0 180 900" preserveAspectRatio="none" className="pointer-events-none absolute top-0 -right-px hidden h-full w-45 fill-surface split:block">
        <path d="M180 0C148 14 130 44 130 96V650C130 775 90 860 0 900H180Z" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 834 64" preserveAspectRatio="none" className="pointer-events-none absolute -bottom-px left-0 hidden h-16 w-full fill-surface sm:block split:hidden">
        <path d="M0 64C20 30 60 20 120 20H620C720 20 790 14 834 0V64Z" />
      </svg>
    </section>
  )
}
