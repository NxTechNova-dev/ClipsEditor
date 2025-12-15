"use client";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";

const features = [
  "start 6-figure income from shorts",
  "Growing audiences faster",
  "With minimal effort required",
];

const testimonials = [
  {
    name: "Sarah Chen",
    role: "Lifestyle Creator",
    avatar: "/azeeem.jpg",
    revenue: "$12,400/month",
    quote: "I went from 500 to 50K followers in 3 months. EditurAI creates content while I sleep!",
    verified: true
  },
  {
    name: "Marcus Johnson",
    role: "Business Coach",
    avatar: "/hasnain.jpeg",
    revenue: "$8,900/month",
    quote: "This AI does what my $4000/month editor used to do. ROI is insane!",
    verified: true
  },
  {
    name: "Emma Rodriguez",
    role: "Fitness Influencer",
    avatar: "/azeem.png",
    revenue: "$15,200/month",
    quote: "From 2 hours of editing to 2 minutes. Now I create 50+ videos per week effortlessly.",
    verified: true
  }
];

const CreatorsSection = () => {
  return (
    <section className="text-white py-20 px-4 sm:px-12 text-center relative z-10">
      {/* Heading */}
      <motion.h2
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1 }}
        className="text-lg sm:text-2xl lg:text-3xl font-bold mb-4 relative z-20"
      >
        <span className="text-white">Make Serious Money</span>
      </motion.h2>

      {/* Subheading */}
      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.2 }}
        className="mt-4 text-base sm:text-lg lg:text-xl text-gray-300 max-w-3xl mx-auto"
      >
        No manual editing, everything on autopilot
      </motion.p>

      {/* Features */}
      <div className="flex flex-wrap justify-center gap-3 sm:gap-6 mt-8">
        {features.map((feature, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: index * 0.2 }}
            className="flex items-center gap-2 sm:gap-3 px-3 sm:px-6 py-2 sm:py-3 bg-gradient-to-r from-[#8B5CF6]/20 to-[#7C3AED]/20 border border-[#8B5CF6]/30 rounded-full text-sm sm:text-base lg:text-lg text-gray-200 hover:scale-105 transition-transform duration-300"
          >
            <span className="text-green-400 text-lg sm:text-xl">✅</span> {feature}
          </motion.div>
        ))}
      </div>

      {/* Visual Proof - Viral Grid */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.4 }}
        className="mt-16 max-w-7xl mx-auto px-4"
      >
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6">
          {[1, 2, 3, 4, 5].map((num) => (
            <div key={num} className="group relative aspect-[9/16] rounded-xl overflow-hidden cursor-pointer shadow-lg border border-white/10 hover:border-[#FFD700] hover:shadow-[0_0_30px_rgba(255,215,0,0.3)] transition-all duration-300 transform hover:scale-105 hover:-translate-y-2">
              <Image
                src={`/assets/viral-reel-${num}.png`}
                alt={`Viral Reel Example ${num}`}
                fill
                className="object-cover"
              />

              {/* Overlay Gradient */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />

              {/* Live Elements */}
              <div className="absolute top-2 right-2 flex flex-col gap-2">
                <div className="bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-[10px] font-medium text-white flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" /> LIVE
                </div>
              </div>

              {/* Hover Play Button */}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 delay-75 scale-50 group-hover:scale-100">
                <div className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/40 shadow-xl">
                  <div className="w-0 h-0 border-t-[8px] border-t-transparent border-l-[14px] border-l-white border-b-[8px] border-b-transparent ml-1" />
                </div>
              </div>

              {/* Stats */}
              <div className="absolute bottom-3 left-3 right-3">
                <div className="flex items-center gap-1 text-xs font-bold text-white mb-1">
                  <span className="text-[#FFD700]">★</span> AI Edited
                </div>
                <div className="h-1 w-full bg-white/20 rounded-full overflow-hidden">
                  <div className="h-full bg-[#FFD700] w-[80%] rounded-full animate-[shimmer_2s_infinite]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Real Creator Testimonials */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.6 }}
        className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 max-w-7xl mx-auto"
      >
        {testimonials.map((testimonial, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.8 + index * 0.2 }}
            className="bg-gray-800/50 border border-[#8B5CF6]/30 rounded-xl p-6 hover:border-[#8B5CF6]/50 transition-all duration-300 hover:transform hover:scale-105 relative"
          >
            <div className="flex text-[#FFD700] absolute top-4 right-4">
              ⭐⭐⭐⭐⭐
            </div>

            <div className="flex items-center mb-4">
              <Image
                src={testimonial.avatar}
                width={50}
                height={50}
                className="rounded-full border-2 border-[#8B5CF6]"
                alt={testimonial.name}
              />
              <div className="ml-3 text-left">
                <div className="flex items-center">
                  <h4 className="font-semibold text-white">{testimonial.name}</h4>
                </div>
                <p className="text-sm text-gray-400">{testimonial.role}</p>
              </div>
            </div>

            <div className="mb-4">
              <div className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#FFD700] to-[#F59E0B] mb-2">{testimonial.revenue}</div>
            </div>

            <p className="text-gray-200 text-sm leading-relaxed italic">
              "{testimonial.quote}"
            </p>
          </motion.div>
        ))}
      </motion.div>

      {/* Social Proof Numbers */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 1.2 }}
        className="mt-16 grid grid-cols-2 sm:grid-cols-4 gap-8 max-w-4xl mx-auto"
      >
        <div className="text-center">
          <div className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">127K+</div>
          <div className="text-gray-400 text-sm mt-1">Happy Creators</div>
        </div>
        <div className="text-center">
          <div className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">2.5M+</div>
          <div className="text-gray-400 text-sm mt-1">Videos Created</div>
        </div>
        <div className="text-center">
          <div className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">$50M+</div>
          <div className="text-gray-400 text-sm mt-1">Revenue Generated</div>
        </div>
        <div className="text-center">
          <div className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">4.9★</div>
          <div className="text-gray-400 text-sm mt-1">Average Rating</div>
        </div>
      </motion.div>

      {/* CTA */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 1.4 }}
        className="mt-12"
      >
        <Link href="/auth/sign-up">
          <button className="bg-gradient-to-r from-purple-700 to-pink-700 hover:from-purple-800 hover:to-pink-800 text-white border-2 border-[#8B5CF6] font-bold py-4 px-8 rounded-full text-lg transform transition-all duration-300 hover:scale-105 shadow-xl">
            Join 127K+ Successful Creators
          </button>
        </Link>
      </motion.div>

    </section>
  );
};

export default CreatorsSection;
