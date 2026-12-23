"use client"

import { useState, useEffect } from "react"
import { useBrandName } from "@/components/providers/brand-provider"
import { renderBrandText } from "@/lib/brand"
import { shopUrl } from "@/lib/shop-content"
import { withRecaptcha } from "@/lib/recaptcha"
import { useForm } from "react-hook-form"
import { toast } from "@/lib/toast"

type FormData = {
    name: string
    email: string
    phone: string
    message: string
}

export default function ContactUsPage() {
    const brand = useBrandName()
    const [loading, setLoading] = useState(false)
    const [cmsData, setCmsData] = useState<any>(null)
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<FormData>()

    useEffect(() => {
        const fetchCmsData = async () => {
            try {
                const res = await fetch("/api/v1/cms/pages?slug=contact")
                const json = await res.json()
                if (json.data) {
                    const contactDetails = json.data.sections?.find((s: any) => s.sectionType === 'contact-details')?.contentJson || {}
                    setCmsData(contactDetails)
                }
            } catch (err) {
                console.error("Failed to load CMS data", err)
            }
        }
        fetchCmsData()
    }, [])

    const onSubmit = async (data: FormData) => {
        setLoading(true)
        try {
            const res = await fetch("/api/v1/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(await withRecaptcha("CONTACT", data as unknown as Record<string, unknown>)),
            })
            const payload = await res.json()

            if (payload.success) {
                toast.success("Your message has been sent successfully!")
                reset()
            } else {
                toast.error(payload.message || "Failed to send message.")
            }
        } catch (error) {
            toast.error("Something went wrong. Please try again.")
        } finally {
            setLoading(false)
        }
    }

    if (!cmsData) return null
    const text = (key: string) => renderBrandText(String(cmsData[key] || ""), brand)
    const cards = ["address","phone","email"].filter(key => text(key))
    return (
        <div className="w-full">

            {/* ================= HERO SECTION ================= */}

            <section
                className="w-full bg-blush px-5 py-16 text-center bg-cover bg-center"
                style={{
                    backgroundImage: shopUrl(cmsData.bgImage) ? `url("${shopUrl(cmsData.bgImage)}")` : undefined,
                }}
            >
                <h1 className="text-3xl md:text-4xl uppercase">
                    {text("title")}
                </h1>

                <p className="text-sm text-gray-600 mt-2 max-w-2xl px-4">
                    {text("description")}
                </p>
            </section>

            {/* ================= GET IN TOUCH ================= */}

            <section className="max-w-6xl mx-auto px-4 py-12">

                <h2 className="font-melon text-primary text-2xl md:text-3xl text-center font-medium">
                    {text("mainTitle")}
                </h2>

                <p className="text-center text-gray-500 mt-2 max-w-xl mx-auto text-sm">
                    {text("mainDescription")}
                </p>

                {/* CONTACT CARDS */}

                {cards.length > 0 && <div className="mt-10 flex flex-wrap justify-center gap-6">
                    {cards.map(key => {
                        const icon = shopUrl(cmsData[`${key}Icon`])
                        return <div key={key} className="min-w-56 flex-1 bg-blush p-6 text-center">
                            {icon && <img src={icon} alt="" width={40} height={40} className="mx-auto mb-3" />}
                            <h3 className="break-words text-sm font-semibold">
                                {key === "address" ? text(key) : <a href={`${key === "phone" ? "tel" : "mailto"}:${text(key)}`}>{text(key)}</a>}
                            </h3>
                            <p className="mt-1 text-xs text-muted-foreground">{text(`${key}Description`)}</p>
                        </div>
                    })}
                </div>}

            </section>

            {/* ================= CONTACT FORM ================= */}

            <section className="max-w-4xl mx-auto px-4 pb-16">

                <div className="border border-border bg-white p-6 md:p-10">

                    <h2 className="font-melon text-primary text-xl md:text-2xl text-center">
                        {text("formTitle")}
                    </h2>

                    <p className="text-center text-gray-500 text-sm mt-2">
                        {text("formDescription")}
                    </p>

                    <div className="border-t mt-6 mb-8"></div>

                    {/* FORM */}

                    <form
                        onSubmit={handleSubmit(onSubmit)}
                        className="space-y-5"
                    >

                        {/* NAME + EMAIL */}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                            <div>
                                <input
                                    type="text"
                                    placeholder="Name"
                                    {...register("name", {
                                        required: "Name is required",
                                    })}
                                    className="w-full border border-border bg-white px-4 py-3 text-sm outline-none focus:border-primary"
                                />
                                {errors.name && (
                                    <p className="text-red-500 text-xs mt-1">
                                        {errors.name.message}
                                    </p>
                                )}
                            </div>

                            <div>
                                <input
                                    type="email"
                                    placeholder="Email *"
                                    {...register("email", {
                                        required: "Email is required",
                                    })}
                                    className="w-full border border-border bg-white px-4 py-3 text-sm outline-none focus:border-primary"
                                />
                                {errors.email && (
                                    <p className="text-red-500 text-xs mt-1">
                                        {errors.email.message}
                                    </p>
                                )}
                            </div>

                        </div>

                        {/* PHONE */}

                        <div>
                            <input
                                type="tel"
                                placeholder="Phone number"
                                {...register("phone")}
                                className="w-full border border-border bg-white px-4 py-3 text-sm outline-none focus:border-primary"
                            />
                        </div>

                        {/* MESSAGE */}

                        <div>
                            <textarea
                                rows={5}
                                placeholder="Your message"
                                {...register("message", {
                                    required: "Message is required",
                                })}
                                className="w-full border border-border bg-white px-4 py-3 text-sm outline-none resize-none focus:border-primary"
                            />

                            {errors.message && (
                                <p className="text-red-500 text-xs mt-1">
                                    {errors.message.message}
                                </p>
                            )}
                        </div>

                        {/* BUTTON */}

                        <button
                            type="submit"
                            disabled={loading}
                            className="bg-primary cursor-pointer text-white px-6 py-3 text-sm font-semibold uppercase tracking-wide hover:bg-secondary transition disabled:opacity-50"
                        >
                            {loading ? "Sending..." : "Send Message"}
                        </button>

                    </form>

                </div>

            </section>

        </div>
    )
}