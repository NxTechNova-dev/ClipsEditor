"use client";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLogoContext } from "@/context/LogoContext";

const words = ["Engaging clips", "viral reels", "youtube shorts", "TikTok"];
const typingSpeed = 100;
const deleteSpeed = 50;
const delayBetweenWords = 1000;

const Hero = () => {
    const [text, setText] = useState("");
    const [wordIndex, setWordIndex] = useState(0);
    const [isDeleting, setIsDeleting] = useState(false);
    const [letterIndex, setLetterIndex] = useState(0);
    const { branding } = useLogoContext();

    useEffect(() => {
        const currentWord = words[wordIndex];

        if (isDeleting) {
            if (letterIndex > 0) {
                setTimeout(() => {
                    setText(currentWord.substring(0, letterIndex - 1));
                    setLetterIndex(letterIndex - 1);
                }, deleteSpeed);
            } else {
                setIsDeleting(false);
                setWordIndex((prev) => (prev + 1) % words.length);
            }
        } else {
            if (letterIndex < currentWord.length) {
                setTimeout(() => {
                    setText(currentWord.substring(0, letterIndex + 1));
                    setLetterIndex(letterIndex + 1);
                }, typingSpeed);
            } else {
                setTimeout(() => setIsDeleting(true), delayBetweenWords);
            }
        }
    }, [text, isDeleting, wordIndex]);

    return (
        <section className="relative text-white px-4 sm:px-6 py-8 sm:py-12 pb-2">
            {/* Two Column Layout */}
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">

                {/* Left Column - Content */}
                <div className="space-y-6 sm:space-y-8">
                    {/* Main Headline */}
                    <motion.h1
                        initial={{ opacity: 0, y: 40 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 1, delay: 0.2 }}
                        className="text-xl sm:text-2xl lg:text-3xl xl:text-4xl font-bold leading-tight"
                    >
                        <span className="bg-clip-text text-transparent bg-gradient-to-r from-yellow-200 via-yellow-400 to-yellow-500 text-lg sm:text-xl lg:text-2xl font-bold tracking-wider uppercase mb-2 block">
                            Go Viral 10x Faster
                        </span>
                        <br />
                        <span className="text-white">Turn long videos into</span>
                        <br />
                        <span className="text-[#FFD700]">
                            {text}
                            <motion.span
                                className="inline-block w-[3px] h-[20px] lg:h-[30px] bg-[#FFD700] ml-2"
                                animate={{ opacity: [0, 1, 0] }}
                                transition={{ repeat: Infinity, duration: 0.8 }}
                            />
                        </span>
                    </motion.h1>

                    {/* Subheading */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 1, delay: 0.4 }}
                        className="space-y-4"
                    >
                        <p className="text-lg sm:text-xl text-gray-300 leading-relaxed max-w-lg">
                            Our AI does what a <span className="text-[#FFD700] font-semibold">$3,000/month video editor</span> does for{" "}
                            <span className="text-white font-semibold">just $19/month</span> - while you sleep
                        </p>
                    </motion.div>

                    {/* CTA */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 1, delay: 0.6 }}
                        className="space-y-4"
                    >
                        <div className="flex flex-col sm:flex-row gap-4">
                            <Link href="/sign-up">
                                <button className="bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold py-3 px-6 lg:py-4 lg:px-8 rounded-lg text-base lg:text-lg transition-all duration-300 hover:scale-105 shadow-lg w-full sm:w-auto">
                                    🚀 Start Creating Free
                                </button>
                            </Link>
                            <button className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold py-3 px-6 lg:py-4 lg:px-8 rounded-lg text-base lg:text-lg transition-all duration-300 hover:scale-105 backdrop-blur-sm w-full sm:w-auto flex items-center justify-center gap-2">
                                <span className="bg-white text-black rounded-full w-6 h-6 flex items-center justify-center text-xs">▶</span> Watch Demo
                            </button>
                        </div>

                        <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-6 text-xs sm:text-sm text-gray-400 pt-2">
                            <span className="flex items-center"><span className="text-green-400 mr-2">✓</span> No Credit Card Required</span>
                            <span className="flex items-center"><span className="text-green-400 mr-2">✓</span> Cancel Anytime</span>
                        </div>
                    </motion.div>

                    {/* Social Proof */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 1, delay: 0.8 }}
                        className="flex flex-col sm:flex-row items-start sm:items-center space-y-3 sm:space-y-0 sm:space-x-4"
                    >
                        <div className="flex -space-x-2">
                            <Image src="/user_avatar_1.png" width={32} height={32} className="rounded-full border-2 border-[#8B5CF6] object-cover" alt="Creator 1" />
                            <Image src="/user_avatar_2.png" width={32} height={32} className="rounded-full border-2 border-[#8B5CF6] object-cover" alt="Creator 2" />
                            <Image src="/user_avatar_3.png" width={32} height={32} className="rounded-full border-2 border-[#8B5CF6] object-cover" alt="Creator 3" />
                        </div>
                        <div>
                            <div className="flex text-[#FFD700] text-sm">
                                ⭐⭐⭐⭐⭐ <span className="text-white ml-2 font-semibold">4.9/5</span>
                            </div>
                            <p className="text-gray-400 text-sm">Trusted by <span className="font-semibold text-white">127,439+</span> creators worldwide</p>
                        </div>
                    </motion.div>
                </div>

                {/* Right Column - Dashboard Mockup */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 1, delay: 0.4 }}
                    className="relative"
                >
                    <div className="relative overflow-hidden rounded-2xl shadow-2xl border border-white/10 group">
                        {/* Glow Effect */}
                        <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 to-pink-600 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>

                        <video
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="relative w-full h-auto rounded-2xl shadow-2xl z-10 border border-white/10"
                        >
                            <source src="/edituranimate.mp4" type="video/mp4" />
                            Your browser does not support the video tag.
                        </video>
                    </div>

                    {/* Image Caption */}
                    <p className="text-center text-gray-400 mt-6 text-sm font-medium tracking-wide">
                        Join 127k+ creators saving <span className="text-[#FFD700]">$10K+/month</span>
                    </p>
                </motion.div>
            </div>
        </section >
    );
};

export default Hero;
