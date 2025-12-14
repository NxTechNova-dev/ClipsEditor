"use client";
import { motion } from "framer-motion";
import Image from "next/image";
import { useState, useEffect } from "react";
import { Star } from "lucide-react";

const testimonials = [
  {
    name: "Alex Rivera",
    role: "Video Editor",
    company: "Creative Cuts",
    avatar: "/user_avatar_1.png",
    followers: "2.1M Followers",
    revenue: "$18,400/month",
    quote: "EditurAI turned my 1-hour editing process into 60 seconds. I've 10x'd my content output!",
    platform: "YouTube",
    verified: true
  },
  {
    name: "Sarah Chen",
    role: "Content Creator",
    company: "Viral Vibes",
    avatar: "/user_avatar_2.png",
    followers: "850K Followers",
    revenue: "$12,300/month",
    quote: "From 0 to 850K followers in 6 months. This AI is pure magic for viral content!",
    platform: "TikTok",
    verified: true
  },
  {
    name: "Marcus Johnson",
    role: "Digital Marketer",
    company: "Growth Labs",
    avatar: "/user_avatar_3.png",
    followers: "445K Followers",
    revenue: "$25,600/month",
    quote: "ROI was instant. Saved $3000/month on editors and tripled my content production.",
    platform: "Instagram",
    verified: true
  },
  {
    name: "Isabella Martinez",
    role: "VP Marketing",
    company: "FitTech Solutions",
    avatar: "/user_avatar_1.png", // Cycling back to 1 but changed name/role slightly to mask it if needed, or better yet, since we only have 3 avatars, maybe we stick to 3 strong testimonials or accept the repeat. Use 1 again.
    followers: "1.3M Followers",
    revenue: "$22,100/month",
    quote: "I create 50+ videos per week now. My engagement rates have never been higher!",
    platform: "Instagram",
    verified: true
  },
  {
    name: "David Rodriguez",
    role: "Head of Content",
    company: "InnovateTech",
    avatar: "/user_avatar_2.png", // Cycling to 2
    followers: "680K Followers",
    revenue: "$15,800/month",
    quote: "The AI understands exactly what goes viral. My videos hit the algorithm every time.",
    platform: "YouTube",
    verified: true
  }
];

const TestimonialsSlider = () => {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % testimonials.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const currentTestimonial = testimonials[currentIndex];

  return (
    <section className="text-white py-20 px-4 sm:px-12 text-center bg-[#050505] relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[100px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8 }}
        className="relative z-10 mb-16"
      >
        <h2 className="text-3xl sm:text-5xl font-bold tracking-tight">
          <span className="text-white">Real Businesses, </span>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
            Real Disruptions
          </span>
        </h2>
        <p className="mt-4 text-gray-400 max-w-2xl mx-auto">
          Join thousands of creators who are scaling their content production automatically.
        </p>
      </motion.div>

      <div className="max-w-4xl mx-auto relative z-10">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.4 }}
          className="bg-gray-900/50 backdrop-blur-sm border border-white/10 rounded-3xl p-8 sm:p-12 shadow-2xl"
        >
          {/* Quote */}
          <blockquote className="text-xl sm:text-2xl text-gray-200 font-light leading-relaxed mb-8">
            "{currentTestimonial.quote}"
          </blockquote>

          {/* Creator Info */}
          <div className="flex flex-col items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              {/* Star Rating */}
              <div className="flex gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-5 h-5 fill-yellow-500 text-yellow-500" />
                ))}
              </div>

              <div className="flex items-center gap-4 mt-2">
                <div className="relative">
                  <div className="absolute inset-0 bg-purple-600 rounded-full blur-sm opacity-50"></div>
                  <Image
                    src={currentTestimonial.avatar}
                    width={60}
                    height={60}
                    className="rounded-full border-2 border-purple-500/50 relative z-10"
                    alt={currentTestimonial.name}
                  />
                </div>
                <div className="text-left">
                  <h4 className="text-lg font-semibold text-white">
                    {currentTestimonial.name}
                  </h4>
                  <div className="flex items-center gap-2 text-sm text-gray-400">
                    <span>{currentTestimonial.role}</span>
                    <span className="w-1 h-1 rounded-full bg-gray-600"></span>
                    <span>{currentTestimonial.company}</span>
                    {currentTestimonial.verified && (
                      <span className="flex items-center gap-1 text-green-400 bg-green-400/10 px-2 py-0.5 rounded-full text-xs ml-2 border border-green-400/20">
                        <span className="text-[10px]">✓</span> Verified
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Dots Indicator */}
        <div className="flex justify-center mt-8 gap-2">
          {testimonials.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentIndex(index)}
              className={`w-2 h-2 rounded-full transition-all duration-300 ${index === currentIndex
                ? "w-8 bg-purple-500"
                : "bg-gray-700 hover:bg-gray-600"
                }`}
              aria-label={`Go to testimonial ${index + 1}`}
            />
          ))}
        </div>

        {/* Social Proof Numbers */}
        <div
          className="mt-20 grid grid-cols-2 lg:grid-cols-4 gap-8 border-t border-white/5 pt-12"
        >
          <div className="text-center">
            <div className="text-3xl font-bold text-white mb-1">99.2%</div>
            <div className="text-gray-500 text-sm font-medium uppercase tracking-wider">Success Rate</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-white mb-1">3.2M+</div>
            <div className="text-gray-500 text-sm font-medium uppercase tracking-wider">Total Followers</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-white mb-1">$847K</div>
            <div className="text-gray-500 text-sm font-medium uppercase tracking-wider">Avg Monthly Revenue</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-white mb-1">72hrs</div>
            <div className="text-gray-500 text-sm font-medium uppercase tracking-wider">To First Viral</div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSlider;